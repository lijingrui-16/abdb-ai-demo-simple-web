let animationList: any = null
import store from '@/stores'
/**
 * 播放初始化导览
 */
export const playInitAnimation = async (type = AnimationType.Init, g = '__g') => {
  const nameArr = [
    'Init',
    'Landuse',
    'BDMS',
    'SAC_main',
    'Pipelines_Sewerage',
    'init0510',
    'server',
  ]
  if (animationList) {
    const obj = animationList.data.filter((item: any) => item.name == nameArr[type])
    console.log(obj[0].id)
    if (g === '__g') {
      await __g.camera.playAnimation(obj[0].id)
    }
    if (g === '__g2') {
      // @ts-ignore
      await __g2.camera.playAnimation(obj[0].id)
    }
    return
  }
  const res: any = await __g.camera.getAnimationList()
  let list = await fdapi.camera.getAnimationList()
  store.dtsStore.setAnimationList(list.data)
  animationList = res
  const obj = res.data.filter((item: any) => item.name == nameArr[type])
  if (g === '__g') {
    await __g.camera.playAnimation(obj[0].id)
  }
  if (g === '__g2') {
    // @ts-ignore
    await __g2.camera.playAnimation(obj[0].id)
  }
}

/**
 * 导览名字枚举
 */
export enum AnimationType {
  /**
   * portal初始化导览
   */
  Init = 0,
  /**
   * 用地规划
   */
  Landuse = 1,
  /**
   * BMDS
   */
  BDMS = 2,
  /**
   * 初始化镜头
   */
  SAC_main = 3,
  /***
   * 管线镜头
   */
  Pipelines_Sewerage = 4,
  Init_DATA = 5,
  SERVER = 6,
}
export const playInitAnimationByName = async (name: string, g = '__g', config: any = '') => {
  if (animationList) {
    const obj = animationList.data.filter((item: any) => item.name == name)
    if (g === '__g') {
      await __g.camera.playAnimation(obj[0].id, config)
    }
    if (g === '__g2') {
      // @ts-ignore
      await __g2.camera.playAnimation(obj[0].id, config)
    }
    return
  }
  const res: any = await __g.camera.getAnimationList()
  animationList = res
  const obj = res.data.filter((item: any) => item.name == name)
  if (g === '__g') {
    await __g.camera.playAnimation(obj[0].id, config)
  }
  if (g === '__g2') {
    // @ts-ignore
    await __g2.camera.playAnimation(obj[0].id, config)
  }
}
