// AirCity 地图引擎 SDK 的 no-op 桩。
// 原项目中 fdapi / __g 等全局对象由 ac.min.js（3D 引擎 SDK）提供；
// 本 demo 没有引擎环境，用 Proxy 把任意层级的方法调用都吞掉并返回
// Promise.resolve({ data: [] })，保证 aiActions.ts 等地图交互代码不抛错。
;(function (w) {
  function makeNoopApi(name) {
    var cache = {}
    var fn = function () {}
    return new Proxy(fn, {
      get: function (_target, prop) {
        if (prop === 'then' || prop === 'catch' || prop === 'finally') return undefined
        if (prop === Symbol.toPrimitive || prop === 'toString') {
          return function () {
            return '[engine-stub ' + name + ']'
          }
        }
        var key = String(prop)
        if (!(key in cache)) cache[key] = makeNoopApi(name + '.' + key)
        return cache[key]
      },
      apply: function (_target, _thisArg, args) {
        if (w.config && w.config.showLog) {
          console.debug('[engine-stub] ' + name + '()', args)
        }
        return Promise.resolve({ data: [] })
      },
    })
  }

  if (!w.fdapi) w.fdapi = makeNoopApi('fdapi')
  if (!w.__g) w.__g = makeNoopApi('__g')
  if (!w.__g2) w.__g2 = makeNoopApi('__g2')

  // 引擎枚举 / 常量：返回安全的占位值
  if (!w.Color) {
    w.Color = new Proxy(
      {},
      {
        get: function () {
          return [1, 1, 1, 1]
        },
      },
    )
  }
  var enumStub = function () {
    return new Proxy(
      {},
      {
        get: function () {
          return 0
        },
      },
    )
  }
  if (!w.RendererType) w.RendererType = enumStub()
  if (!w.FieldType) w.FieldType = enumStub()
  if (!w.VisualType) w.VisualType = enumStub()
  if (!w.PolygonStyle) w.PolygonStyle = enumStub()
  if (!w.Polygon3DStyle) w.Polygon3DStyle = enumStub()
})(window)
