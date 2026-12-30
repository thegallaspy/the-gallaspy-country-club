export type QueueView =
  | {state:"signed-out"} | {state:"denied"} | {state:"unavailable"}
  | {state:"ready";requests:Array<{id:string;status:"requested"|"processing";requestedAt:string;dueAt:string;assignment:"mine"|"assigned"|"unclaimed";ownRequest:boolean}>;
    summary:{pending:number;unclaimed:number;dueWithin24h:number;overdue:number;nextDue:string|null};truncated:boolean;inconsistent:boolean};
export function readQueueView(response:Response):Promise<QueueView>;
