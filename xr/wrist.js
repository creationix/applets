import * as mat4 from '../vendor/gl-matrix-3.3.0/mat4.js'

// One off-hand anchor for both eyes, in XR reference space. Keep its
// angular position over the controller but move the text plane out so a
// player can raise a hand without having to focus at arm's length.
export function wristPanel () {
  const model=mat4.create(), center=new Float32Array(3), anchor=new Float32Array(3)
  const up=[0,1,0], size=[1.8,1.8,1]
  let last
  return function place (head,hand,time) {
    if (!hand) { last=undefined; return null }
    const blend=last===undefined ? 1 : 1-Math.exp(-(time-last)/42)
    last=time
    for (let i=0;i<3;i++) {
      center[i]=head[12+i]
      anchor[i]+=blend*(hand[12+i]+(i===1 ? .085 : 0)-anchor[i])
    }
    const x=anchor[0]-center[0],y=anchor[1]-center[1],z=anchor[2]-center[2]
    const distance=Math.hypot(x,y,z)
    if (distance<.16 || Math.hypot(x,z)<.06 || x*head[8]+y*head[9]+z*head[10]>=0) return null
    // The panel's +Z face must point toward the viewer for back-face culling.
    mat4.targetTo(model,center,anchor,up)
    mat4.scale(model,model,size)
    for (let i=0;i<3;i++) model[12+i]=center[i]+(anchor[i]-center[i])*size[0]/distance
    return model
  }
}
