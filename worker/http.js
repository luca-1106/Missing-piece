export const json = (body,status=200,extra={}) => Response.json(body,{status,headers:{
  'cache-control':'private, no-store','x-content-type-options':'nosniff',...extra
}});
const maxBytes = 8 * 1024 * 1024;

export async function requestText(request, limit=maxBytes) {
  if (Number(request.headers.get('content-length')) > limit || !request.body) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let bytes=0;
  let text='';
  try {
    for (;;) {
      const {value,done}=await reader.read();
      if(done) return text+decoder.decode();
      bytes+=value.byteLength;
      if(bytes>limit){await reader.cancel();return null;}
      text+=decoder.decode(value,{stream:true});
    }
  } finally { reader.releaseLock(); }
}
