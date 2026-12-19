// One in-flight bitmap. Never queue stale camera frames.
export function startVision(){
 const worker=new Worker(new URL('./vision-l.js',import.meta.url));
 let pending,timeout,closed=false;
 function wait(ms){
  return new Promise((resolve,reject)=>{
   pending={resolve,reject};
   timeout=setTimeout(()=>close('识别超时'),ms);
  });
 }
 function close(reason='已关闭'){
  closed=true;worker.terminate();clearTimeout(timeout);
  pending?.reject(new Error(reason));pending=null;
 }
 worker.onerror=e=>close(e.message);
 worker.onmessage=({data})=>{
  if(data.error){close(data.error);return}
  clearTimeout(timeout);pending?.resolve(data);pending=null;
 };
 return {ready:wait(15000),close,async detect(video,now){
  const frame=await createImageBitmap(video);
  if(closed){frame.close();throw Error('已关闭')}
  try{worker.postMessage({frame,now},[frame])}
  catch(e){frame.close();throw e}
  return wait(2500);
 }};
}
