import UIKit
import WebKit
import Capacitor
import SquareInAppPaymentsSDK

@UIApplicationMain
class AppDelegate: UIResponder, UIApplicationDelegate {

    var window: UIWindow?

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        // Override point for customization after application launch.
        return true
    }

    func applicationWillResignActive(_ application: UIApplication) {
        // Sent when the application is about to move from active to inactive state. This can occur for certain types of temporary interruptions (such as an incoming phone call or SMS message) or when the user quits the application and it begins the transition to the background state.
        // Use this method to pause ongoing tasks, disable timers, and invalidate graphics rendering callbacks. Games should use this method to pause the game.
    }

    func applicationDidEnterBackground(_ application: UIApplication) {
        // Use this method to release shared resources, save user data, invalidate timers, and store enough application state information to restore your application to its current state in case it is terminated later.
        // If your application supports background execution, this method is called instead of applicationWillTerminate: when the user quits.
    }

    func applicationWillEnterForeground(_ application: UIApplication) {
        // Called as part of the transition from the background to the active state; here you can undo many of the changes made on entering the background.
    }

    func applicationDidBecomeActive(_ application: UIApplication) {
        // Restart any tasks that were paused (or not yet started) while the application was inactive. If the application was previously in the background, optionally refresh the user interface.
    }

    func applicationWillTerminate(_ application: UIApplication) {
        // Called when the application is about to terminate. Save data if appropriate. See also applicationDidEnterBackground:.
    }

    func application(_ app: UIApplication, open url: URL, options: [UIApplication.OpenURLOptionsKey: Any] = [:]) -> Bool {
        // Called when the app was launched with a url. Feel free to add additional processing here,
        // but if you want the App API to support tracking app url opens, make sure to keep this call
        return ApplicationDelegateProxy.shared.application(app, open: url, options: options)
    }

    func application(_ application: UIApplication, continue userActivity: NSUserActivity, restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void) -> Bool {
        // Called when the app was launched with an activity, including Universal Links.
        // Feel free to add additional processing here, but if you want the App API to support
        // tracking app url opens, make sure to keep this call
        return ApplicationDelegateProxy.shared.application(application, continue: userActivity, restorationHandler: restorationHandler)
    }

}


/* V3.42 C1: Native payment bridge foundation.
   Card entry and payment submission remain disabled
   until verified transaction handlers are connected. */

@objc(GallaspyPaymentPlugin)
public class GallaspyPaymentPlugin: CAPPlugin, CAPBridgedPlugin,
    SQIPCardEntryViewControllerDelegate {

    private var pendingCall: CAPPluginCall?
    private var paymentController: UINavigationController?
    private var receivedSandboxToken = false

    public let identifier = "GallaspyPaymentPlugin"
    public let jsName = "GallaspyPayment"

    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(
            name: "getCapabilities",
            returnType: CAPPluginReturnPromise
        ),
        CAPPluginMethod(
            name: "testSandboxCardEntry",
            returnType: CAPPluginReturnPromise
        )
    ]


    // Development-only card-entry verification.
    // Never sends a payment token or submits a charge.

    @objc public func testSandboxCardEntry(_ call: CAPPluginCall) {
        #if DEBUG

        DispatchQueue.main.async { [weak self] in
            guard let self = self else {
                call.reject("Payment interface unavailable.")
                return
            }

            guard self.pendingCall == nil else {
                call.reject("Another card entry session is active.")
                return
            }

            guard let applicationID = call.getString("applicationId"),
                  applicationID.hasPrefix("sandbox-sq0idb-"),
                  applicationID.count > 20 else {
                call.reject("A valid Square Sandbox application ID is required.")
                return
            }

            guard let presenter = self.bridge?.viewController,
                  presenter.viewIfLoaded?.window != nil,
                  presenter.presentedViewController == nil else {
                call.reject("Close the current screen before testing card entry.")
                return
            }

            SQIPInAppPaymentsSDK.squareApplicationID = applicationID

            let theme = SQIPTheme()
            let entry = SQIPCardEntryViewController(theme: theme)

            entry.delegate = self
            entry.collectPostalCode = true

            let navigation = UINavigationController(
                rootViewController: entry
            )

            navigation.modalPresentationStyle = .fullScreen
            navigation.isModalInPresentation = true

            self.pendingCall = call
            self.receivedSandboxToken = false
            self.paymentController = navigation

            presenter.present(navigation, animated: true)
        }

        #else

        call.reject("Sandbox card entry is disabled in release builds.")

        #endif
    }

    public func cardEntryViewController(
        _ cardEntryViewController: SQIPCardEntryViewController,
        didObtain cardDetails: SQIPCardDetails,
        completionHandler: @escaping (Error?) -> Void
    ) {
        receivedSandboxToken = !cardDetails.nonce.isEmpty

        // No token is retained, returned to JavaScript,
        // logged or submitted to a payment endpoint.

        completionHandler(
            NSError(
                domain: "GallaspySandbox",
                code: 1,
                userInfo: [
                    NSLocalizedDescriptionKey:
                    receivedSandboxToken
                    ? "Sandbox token received. No payment was submitted. Close this test to continue."
                    : "Token verification unsuccessful."
                ]
            )
        )
    }

    public func cardEntryViewController(
        _ cardEntryViewController: SQIPCardEntryViewController,
        didCompleteWith status: SQIPCardEntryCompletionStatus
    ) {
        let call = pendingCall
        let received = receivedSandboxToken

        pendingCall = nil
        receivedSandboxToken = false

        let controller = paymentController
        paymentController = nil

        controller?.dismiss(animated: true)

        call?.resolve([
            "sandboxTest": true,
            "tokenizationVerified": received,
            "paymentSubmitted": false
        ])
    }

    @objc public func getCapabilities(_ call: CAPPluginCall) {
        call.resolve([
            "bridgeAvailable": true,
            "platform": "ios",
            "cardEntryEnabled": false,
            "sandboxCardEntryAvailable": _isDebugAssertConfiguration(),
            "paymentEnabled": false
        ])
    }
}

@objc(GallaspyAppearancePlugin)
final class GallaspyAppearancePlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "GallaspyAppearancePlugin"
    let jsName = "GallaspyAppearance"
    let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "setTheme", returnType: CAPPluginReturnPromise)]

    @objc func setTheme(_ call: CAPPluginCall) {
        guard let theme = call.getString("theme"), theme == "day" || theme == "night" else {
            call.reject("Invalid appearance")
            return
        }

        DispatchQueue.main.async {
            guard let controller = self.bridge?.viewController as? GallaspyPaymentBridgeController else {
                call.reject("Appearance controller unavailable")
                return
            }
            controller.updateStatusBar(night: theme == "night")
            call.resolve()
        }
    }
}

@objc(GallaspyPaymentBridgeController)
class GallaspyPaymentBridgeController: CAPBridgeViewController {

    private var nightAppearance = false

    override var preferredStatusBarStyle: UIStatusBarStyle {
        nightAppearance ? .lightContent : .darkContent
    }

    func updateStatusBar(night: Bool) {
        guard nightAppearance != night else { return }
        nightAppearance = night
        setNeedsStatusBarAppearanceUpdate()
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        setNeedsStatusBarAppearanceUpdate()
    }

    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(
            GallaspyPaymentPlugin()
        )
        bridge?.registerPluginInstance(GallaspyAppearancePlugin())

        #if DEBUG
        if #available(iOS 16.4, *) {
            webView?.isInspectable = true
        }
        #else
        if #available(iOS 16.4, *) {
            webView?.isInspectable = false
        }
        #endif
    }
}
