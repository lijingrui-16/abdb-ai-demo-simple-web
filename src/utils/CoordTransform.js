import proj4 from 'proj4'
const epsg = {
  4513: '+proj=tmerc +lat_0=0 +lon_0=75 +k=1 +x_0=25500000 +y_0=0 +ellps=GRS80 +units=m +no_defs', //zone 25
  4514: '+proj=tmerc +lat_0=0 +lon_0=78 +k=1 +x_0=26500000 +y_0=0 +ellps=GRS80 +units=m +no_defs', //zone 26
  4515: '+proj=tmerc +lat_0=0 +lon_0=81 +k=1 +x_0=27500000 +y_0=0 +ellps=GRS80 +units=m +no_defs', //zone 27
  4516: '+proj=tmerc +lat_0=0 +lon_0=84 +k=1 +x_0=28500000 +y_0=0 +ellps=GRS80 +units=m +no_defs', //zone 28
  4517: '+proj=tmerc +lat_0=0 +lon_0=87 +k=1 +x_0=29500000 +y_0=0 +ellps=GRS80 +units=m +no_defs', //zone 29
  4518: '+proj=tmerc +lat_0=0 +lon_0=90 +k=1 +x_0=30500000 +y_0=0 +ellps=GRS80 +units=m +no_defs', //zone 30
  4519: '+proj=tmerc +lat_0=0 +lon_0=93 +k=1 +x_0=31500000 +y_0=0 +ellps=GRS80 +units=m +no_defs', //zone 31
  4520: '+proj=tmerc +lat_0=0 +lon_0=96 +k=1 +x_0=32500000 +y_0=0 +ellps=GRS80 +units=m +no_defs', //zone 32
  4521: '+proj=tmerc +lat_0=0 +lon_0=99 +k=1 +x_0=33500000 +y_0=0 +ellps=GRS80 +units=m +no_defs', //zone 33
  4522: '+proj=tmerc +lat_0=0 +lon_0=102 +k=1 +x_0=34500000 +y_0=0 +ellps=GRS80 +units=m +no_defs', //zone 34
  4523: '+proj=tmerc +lat_0=0 +lon_0=105 +k=1 +x_0=35500000 +y_0=0 +ellps=GRS80 +units=m +no_defs', //zone 35
  4524: '+proj=tmerc +lat_0=0 +lon_0=108 +k=1 +x_0=36500000 +y_0=0 +ellps=GRS80 +units=m +no_defs', //zone 36
  4525: '+proj=tmerc +lat_0=0 +lon_0=111 +k=1 +x_0=37500000 +y_0=0 +ellps=GRS80 +units=m +no_defs', //zone 37
  4526: '+proj=tmerc +lat_0=0 +lon_0=114 +k=1 +x_0=38500000 +y_0=0 +ellps=GRS80 +units=m +no_defs', //zone 38
  4527: '+proj=tmerc +lat_0=0 +lon_0=117 +k=1 +x_0=39500000 +y_0=0 +ellps=GRS80 +units=m +no_defs', //zone 39
  4528: '+proj=tmerc +lat_0=0 +lon_0=120 +k=1 +x_0=40500000 +y_0=0 +ellps=GRS80 +units=m +no_defs', //zone 40
  4529: '+proj=tmerc +lat_0=0 +lon_0=123 +k=1 +x_0=41500000 +y_0=0 +ellps=GRS80 +units=m +no_defs', //zone 41
  4530: '+proj=tmerc +lat_0=0 +lon_0=126 +k=1 +x_0=42500000 +y_0=0 +ellps=GRS80 +units=m +no_defs', //zone 42
  4531: '+proj=tmerc +lat_0=0 +lon_0=129 +k=1 +x_0=43500000 +y_0=0 +ellps=GRS80 +units=m +no_defs', //zone 43
  4532: '+proj=tmerc +lat_0=0 +lon_0=132 +k=1 +x_0=44500000 +y_0=0 +ellps=GRS80 +units=m +no_defs', //zone 44
  4533: '+proj=tmerc +lat_0=0 +lon_0=135 +k=1 +x_0=45500000 +y_0=0 +ellps=GRS80 +units=m +no_defs', //zone 45
  4534: '+proj=tmerc +lat_0=0 +lon_0=75 +k=1 +x_0=500000 +y_0=0 +ellps=GRS80 +units=m +no_defs', //75E
  4535: '+proj=tmerc +lat_0=0 +lon_0=78 +k=1 +x_0=500000 +y_0=0 +ellps=GRS80 +units=m +no_defs', //78E
  4536: '+proj=tmerc +lat_0=0 +lon_0=81 +k=1 +x_0=500000 +y_0=0 +ellps=GRS80 +units=m +no_defs', //81E
  4537: '+proj=tmerc +lat_0=0 +lon_0=84 +k=1 +x_0=500000 +y_0=0 +ellps=GRS80 +units=m +no_defs', //84E
  4538: '+proj=tmerc +lat_0=0 +lon_0=87 +k=1 +x_0=500000 +y_0=0 +ellps=GRS80 +units=m +no_defs', //87E
  4539: '+proj=tmerc +lat_0=0 +lon_0=90 +k=1 +x_0=500000 +y_0=0 +ellps=GRS80 +units=m +no_defs', //90E
  4540: '+proj=tmerc +lat_0=0 +lon_0=93 +k=1 +x_0=500000 +y_0=0 +ellps=GRS80 +units=m +no_defs', //93E
  4541: '+proj=tmerc +lat_0=0 +lon_0=96 +k=1 +x_0=500000 +y_0=0 +ellps=GRS80 +units=m +no_defs', //96E
  4542: '+proj=tmerc +lat_0=0 +lon_0=99 +k=1 +x_0=500000 +y_0=0 +ellps=GRS80 +units=m +no_defs', //99E
  4543: '+proj=tmerc +lat_0=0 +lon_0=102 +k=1 +x_0=500000 +y_0=0 +ellps=GRS80 +units=m +no_defs', //102E
  4544: '+proj=tmerc +lat_0=0 +lon_0=105 +k=1 +x_0=500000 +y_0=0 +ellps=GRS80 +units=m +no_defs', //105E
  4545: '+proj=tmerc +lat_0=0 +lon_0=108 +k=1 +x_0=500000 +y_0=0 +ellps=GRS80 +units=m +no_defs', //108E
  4546: '+proj=tmerc +lat_0=0 +lon_0=111 +k=1 +x_0=500000 +y_0=0 +ellps=GRS80 +units=m +no_defs', //111E
  4547: '+proj=tmerc +lat_0=0 +lon_0=114 +k=1 +x_0=500000 +y_0=0 +ellps=GRS80 +units=m +no_defs', //114E
  4548: '+proj=tmerc +lat_0=0 +lon_0=117 +k=1 +x_0=500000 +y_0=0 +ellps=GRS80 +units=m +no_defs', //117E
  4549: '+proj=tmerc +lat_0=0 +lon_0=120 +k=1 +x_0=500000 +y_0=0 +ellps=GRS80 +units=m +no_defs', //120E
  4550: '+proj=tmerc +lat_0=0 +lon_0=123 +k=1 +x_0=500000 +y_0=0 +ellps=GRS80 +units=m +no_defs', //123E
  4551: '+proj=tmerc +lat_0=0 +lon_0=126 +k=1 +x_0=500000 +y_0=0 +ellps=GRS80 +units=m +no_defs', //126E
  4552: '+proj=tmerc +lat_0=0 +lon_0=129 +k=1 +x_0=500000 +y_0=0 +ellps=GRS80 +units=m +no_defs', //129E
  4553: '+proj=tmerc +lat_0=0 +lon_0=132 +k=1 +x_0=500000 +y_0=0 +ellps=GRS80 +units=m +no_defs', //132E
  4554: '+proj=tmerc +lat_0=0 +lon_0=135 +k=1 +x_0=500000 +y_0=0 +ellps=GRS80 +units=m +no_defs', //135E
  4490: '+proj=longlat +ellps=GRS80 +no_defs',
  4326: '+proj=longlat +datum=WGS84 +no_defs',
  // UTM 北半球 (WGS84)
  32639: '+proj=utm +zone=39 +datum=WGS84 +units=m +no_defs', // UTM 39N (48°E-54°E)
  32640: '+proj=utm +zone=40 +datum=WGS84 +units=m +no_defs', // UTM 40N (54°E-60°E)
  // Web Mercator (WGS 84 / Pseudo-Mercator)
  3857: '+proj=merc +a=6378137 +b=6378137 +lat_ts=0 +lon_0=0 +x_0=0 +y_0=0 +k=1 +units=m +nadgrids=@null +wktext +no_defs',
}
const bounds = {
  4513: [25375272.5, 3964462.46, 25635574.13, 4502787.6], //zone 25
  4514: [26356780.75, 3434300.42, 26643219.25, 4633842.66], //zone 26
  4515: [27355189.72, 3314570.81, 27645775.79, 5083856.92], //zone 27
  4516: [28352803.51, 3127255.35, 28647196.49, 5233908.47], //zone 28
  4517: [29352176.08, 3076278.18, 29647823.92, 5450729.14],
  4518: [30350541.6, 3023088.23, 30649458.4, 5366231.03],
  4519: [31352054.43, 3066304.78, 31647945.57, 5000486.51],
  4520: [32352762.3, 3123930.66, 32648219.41, 4930490.22],
  4521: [33344482.32, 2370686.4, 33655517.68, 4737149.55],
  4522: [34344166.57, 2337470.19, 34655833.43, 4729373.22],
  4523: [35345643.07, 2489167.32, 35655386.14, 4676066.76],
  4524: [36341298.83, 2012011.42, 36659759.38, 4704948.48],
  4525: [37341226.58, 2003156.85, 37658773.42, 4998263.83],
  4526: [38344577.88, 2380651.49, 38655422.12, 5036050.38],
  4527: [39345754.3, 2500241.09, 39654245.7, 5528578.96],
  4528: [40347872.25, 2702916.03, 40652127.75, 5912395.2],
  4529: [41352748.57, 3122822.42, 41647251.43, 5937990.42],
  4530: [42372262.47, 4450625.96, 42627737.53, 5897928.74],
  4531: [43374503.76, 4581664.56, 43625496.24, 5569731.71],
  4532: [44376543.13, 4698289.37, 44623456.87, 5417367.63],
  4533: [45383491.84, 5079439.18, 45482969.27, 5363992.61],
  4534: [375272.5, 3964462.46, 635574.13, 4502787.6],
  4535: [356780.75, 3434300.42, 643219.25, 4633842.66],
  4536: [355189.72, 3314570.81, 645775.79, 5083856.92],
  4537: [352803.51, 3127255.35, 647196.49, 5233908.47],
  4538: [352176.08, 3076278.18, 647823.92, 5450729.14],
  4539: [350541.6, 3023088.23, 649458.4, 5366231.03],
  4540: [352054.43, 3066304.78, 647945.57, 5000486.51],
  4541: [352762.3, 3123930.66, 648219.41, 4930490.22],
  4542: [344482.32, 2370686.4, 655517.68, 4737149.55],
  4543: [344166.57, 2337470.19, 655833.43, 4729373.22],
  4544: [345643.07, 2489167.32, 655386.14, 4676066.76],
  4545: [341298.83, 2012011.42, 659759.38, 4704948.48],
  4546: [341226.58, 2003156.85, 658773.42, 4998263.83],
  4547: [344577.88, 2380651.49, 655422.12, 5036050.38],
  4548: [345754.3, 2500241.09, 654245.7, 5528578.96],
  4549: [347872.25, 2702916.03, 652127.75, 5912395.2],
  4550: [352748.57, 3122822.42, 647251.43, 5937990.42],
  4551: [372262.47, 4450625.96, 627737.53, 5897928.74],
  4552: [374503.76, 4581664.56, 625496.24, 5569731.71],
  4553: [376543.13, 4698289.37, 623456.87, 5417367.63],
  4554: [383491.84, 5079439.18, 482969.27, 5363992.61],
  4490: [73.62, 16.7, 134.77, 53.56],
  4326: [-180.0, -90.0, 180.0, 90.0],
  32639: [166021, 0, 833979, 9329000], // UTM 39N 约 [minX, minY, maxX, maxY] 米
  32640: [166021, 0, 833979, 9329000], // UTM 40N
}

const BD_FACTOR = (Math.PI * 3000.0) / 180.0
const PI = Math.PI
const a = 6378245.0
const ee = 0.006693421622965943

class CoordTransform {
  /**
   * 百度坐标系 (BD-09) 与 火星坐标系 (GCJ-02)的转换
   * 即 百度 转 谷歌、高德
   * @param lng
   * @param lat
   * @returns {number[]}
   */
  static BD09ToGCJ02(lng, lat) {
    var x = +lng - 0.0065
    var y = +lat - 0.006
    var z = Math.sqrt(x * x + y * y) - 0.00002 * Math.sin(y * BD_FACTOR)
    var theta = Math.atan2(y, x) - 0.000003 * Math.cos(x * BD_FACTOR)
    var gg_lng = z * Math.cos(theta)
    var gg_lat = z * Math.sin(theta)
    return [gg_lng, gg_lat]
  }

  /**
   * 火星坐标系(GCJ-02) 与 百度坐标系(BD-09)的转换
   * 即谷歌、高德 转 百度
   * @param lng
   * @param lat
   * @returns {number[]}
   */
  static GCJ02ToBD09(lng, lat) {
    lat = +lat
    lng = +lng
    var z = Math.sqrt(lng * lng + lat * lat) + 0.00002 * Math.sin(lat * BD_FACTOR)
    var theta = Math.atan2(lat, lng) + 0.000003 * Math.cos(lng * BD_FACTOR)
    var bd_lng = z * Math.cos(theta) + 0.0065
    var bd_lat = z * Math.sin(theta) + 0.006
    return [bd_lng, bd_lat]
  }

  /**
   * WGS84转GCJ02
   * @param lng
   * @param lat
   * @returns {number[]}
   */
  static WGS84ToGCJ02(lng, lat) {
    var wgLat = +lat
    var wgLon = +lng
    var mgLat = 0
    var mgLon = 0
    if (this.out_of_china(wgLon, wgLat)) {
      mgLat = wgLat
      mgLon = wgLon
    } else {
      var dLat = this.transformLat(wgLon - 105.0, wgLat - 35.0)
      var dLon = this.transformLon(wgLon - 105.0, wgLat - 35.0)
      var radLat = (wgLat / 180.0) * PI
      var magic = Math.sin(radLat)
      magic = 1 - ee * magic * magic
      var sqrtMagic = Math.sqrt(magic)
      dLat = (dLat * 180.0) / (((a * (1 - ee)) / (magic * sqrtMagic)) * PI)
      dLon = (dLon * 180.0) / ((a / sqrtMagic) * Math.cos(radLat) * PI)
      mgLat = wgLat + dLat
      mgLon = wgLon + dLon
    }
    return [mgLon, mgLat]
  }

  /**
   * GCJ02 转换为 WGS84
   * @param lng
   * @param lat
   * @returns {number[]}
   */
  static GCJ02ToWGS84(lng, lat) {
    var gcjLat = +lat
    var gcjLon = +lng
    var wgs_point = this.toWGS84(gcjLon, gcjLat, gcjLon, gcjLat)
    for (var i = 0; i < 10; ++i) {
      wgs_point = this.toWGS84(wgs_point[0], wgs_point[1], gcjLon, gcjLat)
    }
    return wgs_point
  }

  static toWGS84(wgsLon, wgsLat, gcjLon, gcjLat) {
    var ng_point = this.WGS84ToGCJ02(wgsLon, wgsLat)
    var real_point = [gcjLon - ng_point[0] + wgsLon, gcjLat - ng_point[1] + wgsLat]
    return real_point
  }

  static transformLat(x, y) {
    var ret = -100.0 + 2.0 * x + 3.0 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x))
    ret += ((20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0) / 3.0
    ret += ((20.0 * Math.sin(y * PI) + 40.0 * Math.sin((y / 3.0) * PI)) * 2.0) / 3.0
    ret += ((160.0 * Math.sin((y / 12.0) * PI) + 320 * Math.sin((y * PI) / 30.0)) * 2.0) / 3.0
    return ret
  }

  static transformLon(x, y) {
    var ret = 300.0 + x + 2.0 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x))
    ret += ((20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0) / 3.0
    ret += ((20.0 * Math.sin(x * PI) + 40.0 * Math.sin((x / 3.0) * PI)) * 2.0) / 3.0
    ret += ((150.0 * Math.sin((x / 12.0) * PI) + 300.0 * Math.sin((x / 30.0) * PI)) * 2.0) / 3.0
    return ret
  }

  /**
   * 判断是否在国内，不在国内则不做偏移
   * @param lng
   * @param lat
   * @returns {boolean}
   */
  static out_of_china(lng, lat) {
    const normalizedLat = +lat
    const normalizedLng = +lng
    return (
      normalizedLng < 72.004 ||
      normalizedLng > 137.8347 ||
      normalizedLat < 0.8293 ||
      normalizedLat > 55.8271
    )
  }

  /**
   * 根据wkid进行坐标转换
   * @param {*} originCoord  原始坐标
   * @param {*} targetCoord  需要转换到的坐标
   * @param {*} point  坐标位置  [x,y].
   * coord  [x,y]
   */
  static TransformByEPSG(originCoord, targetCoord, lng, lat) {
    if (epsg[originCoord] && epsg[targetCoord]) {
      let coord = proj4(epsg[originCoord], epsg[targetCoord], [Number(lng), Number(lat)])
      return coord
    } else {
      return '未识别的坐标系'
    }
  }

  /**
   * 获取坐标系的范围
   * @param {*} wkid
   * @returns
   */
  static GetCoordBounds(wkid) {
    if (bounds[wkid]) {
      return bounds[wkid]
    } else {
      return '未识别的坐标系'
    }
  }
}

export default CoordTransform
