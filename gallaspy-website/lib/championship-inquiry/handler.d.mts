type User={id:string;email?:string|null;email_confirmed_at?:string|null;is_anonymous?:boolean};
type Dependencies={
 ready():Promise<boolean>;
 authenticate(token:string):Promise<User|null>;
 persist(userId:string,fingerprint:string,payload:Record<string,unknown>):Promise<unknown>;
};
export function handleInquiry(request:Request,deps:Dependencies):Promise<Response>;
