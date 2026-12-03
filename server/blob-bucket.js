import {BlobNotFoundError,BlobPreconditionFailedError,del,get,head,put} from '@vercel/blob';

const httpTag=etag=>etag.startsWith('"')?etag:'"'+etag+'"';
const record=blob=>({httpEtag:httpTag(blob.etag),uploaded:new Date(blob.uploadedAt)});

export function blobBucket(token, sdk={del,get,head,put}) {
  const creds={token};
  return {
    async head(path) {
      try { return record(await sdk.head(path,creds)); }
      catch (error) {if(error instanceof BlobNotFoundError)return null;throw error;}
    },
    async get(path) {
      const result=await sdk.get(path,{...creds,access:'private',useCache:false});
      if(!result||result.statusCode!==200)return null;
      return {...record(result.blob),body:result.stream,json:()=>new Response(result.stream).json()};
    },
    async put(path,body,{onlyIf,httpMetadata}={}) {
      const match=onlyIf?.get('if-match');
      const createOnly=onlyIf?.get('if-none-match')==='*';
      const options={...creds,access:'private',addRandomSuffix:false,allowOverwrite:!createOnly,
        contentType:httpMetadata?.contentType??'application/json'};
      if(match){
        let before;
        try{before=await sdk.head(path,creds);}
        catch(error){if(error instanceof BlobNotFoundError)return null;throw error;}
        if(httpTag(before.etag)!==match)return null;
        options.ifMatch=before.etag;
      }
      try {
        const saved=await sdk.put(path,body,options);
        return {...record({...saved,uploadedAt:new Date()}),body:null};
      }catch(error){
        if(error instanceof BlobPreconditionFailedError)return null;
        // The SDK currently reports a create-only name collision as a general Blob error.
        if(createOnly&&/blob already exists/i.test(String(error.message))){
          await sdk.head(path,creds);
          return null;
        }
        throw error;
      }
    },
    async delete(path){await sdk.del(path,creds);}
  };
}
