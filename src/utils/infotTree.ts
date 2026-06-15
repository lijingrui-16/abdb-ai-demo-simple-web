import store from '@/stores'

function normalizeInfoTreeItem(item: any, parent?: any) {
  const name = String(item?.name ?? item?.label ?? '').trim()
  let id = String(item?.iD ?? item?.id ?? item?.ID ?? '').trim()

  if (!id && item?.attribute != null) {
    try {
      const attr = JSON.parse(item.attribute)
      const target = Array.isArray(attr) ? attr[0] : attr
      id = String(target?.iD ?? target?.id ?? target?.ID ?? '').trim()
    } catch {
      // ignore malformed attribute
    }
  }

  if (!name || !id) return null

  return {
    ...item,
    name,
    iD: id,
    __parentId: parent?.iD ?? '',
    __parentIndex: parent?.index,
  }
}

function flattenInfoTreeItems(
  items: any,
  parent?: any,
): Array<Record<string, any> & { name: string; iD: string }> {
  if (!Array.isArray(items)) return []

  const out: Array<Record<string, any> & { name: string; iD: string }> = []
  for (const item of items) {
    const normalized = normalizeInfoTreeItem(item, parent)
    if (!normalized) continue

    out.push(normalized)
    out.push(...flattenInfoTreeItems(item?.children, normalized))
  }
  return out
}

/**
 * 获取图层树对象
 * @returns
 */
export async function getLayerTreeObject(res: any) {
  // 图层树
  const layerTreeObject: any = {}
  const allByName: Record<string, string[]> = {}
  const allItems: Array<Record<string, any> & { name: string; iD: string }> = []

  const infotree = flattenInfoTreeItems(res?.infotree ?? [])
  infotree.forEach((item) => {
    const name = item.name
    const id = item.iD

    layerTreeObject[name] = id
    if (!allByName[name]) allByName[name] = []
    allByName[name].push(id)
    allItems.push(item)
  })
  layerTreeObject.__allByName = allByName
  layerTreeObject.__items = allItems
  store.dtsStore.setLayerTreeObject(layerTreeObject)
  return layerTreeObject
}
