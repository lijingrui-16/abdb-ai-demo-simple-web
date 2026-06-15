/**
 * 设施弹窗图标兜底：根据 facilityType 解析为与当前页同目录的 facility-popup-icons/*.svg。
 * 优先使用 FacilitiesTab 传入的 listIconUrl（与 getFacilityListIcon 一致）。
 */
(function (global) {
  function normalizeFacilityType(value) {
    return String(value || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
  }

  /** 归一化 id → 实际存在的 svg 文件名（不含扩展名） */
  var ICON_STEM_ALIAS = {
    'school-private': 'school-public',
    uschool: 'school-public',
    'all-school': 'school-public',
    'park-district': 'parks',
    'park-local': 'parks',
    'park-neighbourhood': 'parks',
    'park-neighbourhoud': 'parks',
    'park-other': 'parks',
    'sport-facilities-health-fitness-centres': 'sport-centres',
    'sport-facilities-outdoor-pitches-courts': 'sport-centres',
    'sport-facilities-sport-centres': 'sport-centres',
    'sport-facilities-swimming-pools': 'sport-centres',
  }

  function resolveStem(norm) {
    if (!norm) return ''
    return ICON_STEM_ALIAS[norm] || norm
  }

  function resolveFacilityPopupIconUrl(facilityType) {
    var norm = normalizeFacilityType(facilityType)
    var stem = resolveStem(norm)
    if (!stem) return ''
    try {
      return new URL('facility-popup-icons/' + stem + '.svg', window.location.href).href
    } catch (e) {
      return ''
    }
  }

  global.__livabilityResolveFacilityPopupIcon = resolveFacilityPopupIconUrl
  global.__livabilityNormalizeFacilityType = normalizeFacilityType
})(typeof window !== 'undefined' ? window : this)
