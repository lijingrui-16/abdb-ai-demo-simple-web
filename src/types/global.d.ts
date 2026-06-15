// 全局对象声明：
// - config / remconfig 来自 public/config.js、public/remconfig.js（经典 script 注入全局作用域）
// - DigitalTwinPlayer / __g / fdapi / Color 等引擎全局见 DigitalTwinPlayer.d.ts；
//   无引擎环境下由 public/engine-stub.js 提供 no-op 桩，Player.vue 连接成功后会覆盖为真实 API。
declare let config: any
declare const remconfig: {
  readonly DTSize: number
}

declare const __g2: any
declare const PolygonStyle: any
