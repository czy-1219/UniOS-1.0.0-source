export function localMutation(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return request.headers.get("sec-fetch-site") !== "cross-site";
  try { return new URL(origin).host === request.headers.get("host"); }
  catch { return false; }
}
export function failure(error:string,status:number) { return Response.json({error},{status}); }
