// Classic worker: the bundled MediaPipe WASM loader uses importScripts.
let pose,hands;
async function init(){
 const {FilesetResolver,PoseLandmarker,HandLandmarker}=await import('../v010/vision/vision_bundle.mjs');
 const path=file=>new URL(file,self.location.href).href;
 const files=await FilesetResolver.forVisionTasks(path('../v010/vision'));
 pose=await PoseLandmarker.createFromOptions(files,{
  baseOptions:{modelAssetPath:path('../v010/vision/pose.task'),delegate:'CPU'},
  runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:.42,minPosePresenceConfidence:.42,
  minTrackingConfidence:.44,outputSegmentationMasks:false});
 hands=await HandLandmarker.createFromOptions(files,{
  baseOptions:{modelAssetPath:path('hand.task'),delegate:'CPU'},runningMode:'VIDEO',
  numHands:2,minHandDetectionConfidence:.5,minHandPresenceConfidence:.5,minTrackingConfidence:.5});
 postMessage({ready:true});
}
self.onmessage=({data:{frame,now}})=>{
 try{
  const points=pose.detectForVideo(frame,now).landmarks[0];
  const result=points?hands.detectForVideo(frame,now):null;
  postMessage({points,result});
 }catch(e){postMessage({error:String(e)})}
 finally{frame.close()}
};
init().catch(e=>postMessage({error:String(e)}));
