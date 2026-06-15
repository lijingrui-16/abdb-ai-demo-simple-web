function isPlainObject(value) {
  return Object.prototype.toString.call(value) === '[object Object]'
}

function cloneOption(option) {
  return JSON.parse(JSON.stringify(option ?? {}))
}

function normalizeAxis(axis) {
  if (!axis) return axis

  const apply = (target) => {
    if (!isPlainObject(target)) return target

    return {
      ...target,
      axisLabel: {
        color: 'rgba(255, 255, 255, 0.72)',
        ...(target.axisLabel ?? {}),
      },
      axisLine: {
        ...(target.axisLine ?? {}),
        lineStyle: {
          color: 'rgba(255, 255, 255, 0.18)',
          ...(target.axisLine?.lineStyle ?? {}),
        },
      },
      splitLine: {
        ...(target.splitLine ?? {}),
        lineStyle: {
          color: 'rgba(255, 255, 255, 0.12)',
          ...(target.splitLine?.lineStyle ?? {}),
        },
      },
      nameTextStyle: {
        color: 'rgba(255, 255, 255, 0.72)',
        ...(target.nameTextStyle ?? {}),
      },
    }
  }

  return Array.isArray(axis) ? axis.map(apply) : apply(axis)
}

function normalizeSeries(series = []) {
  return series.map((item) => {
    if (!isPlainObject(item)) return item

    return {
      ...item,
      label: item.label
        ? {
            color: 'rgba(255, 255, 255, 0.78)',
            ...item.label,
          }
        : item.label,
    }
  })
}

export function adaptEchartsOptionForAiDialog(option) {
  const normalizedOption = cloneOption(option)

  normalizedOption.backgroundColor = 'transparent'
  normalizedOption.textStyle = {
    color: 'rgba(255, 255, 255, 0.82)',
    ...(normalizedOption.textStyle ?? {}),
  }
  normalizedOption.title = normalizedOption.title
    ? {
        ...normalizedOption.title,
        left: normalizedOption.title.left ?? 'center',
        textStyle: {
          color: '#F5F7FA',
          fontSize: 14,
          fontWeight: 600,
          ...(normalizedOption.title.textStyle ?? {}),
        },
        subtextStyle: {
          color: 'rgba(255, 255, 255, 0.56)',
          ...(normalizedOption.title.subtextStyle ?? {}),
        },
      }
    : normalizedOption.title

  normalizedOption.legend = normalizedOption.legend
    ? {
        ...normalizedOption.legend,
        top: normalizedOption.legend.top ?? 'bottom',
        textStyle: {
          color: 'rgba(255, 255, 255, 0.72)',
          ...(normalizedOption.legend.textStyle ?? {}),
        },
      }
    : normalizedOption.legend

  normalizedOption.tooltip = {
    confine: true,
    backgroundColor: 'rgba(15, 23, 42, 0.92)',
    borderColor: 'rgba(255, 255, 255, 0.12)',
    textStyle: {
      color: '#F8FAFC',
      ...(normalizedOption.tooltip?.textStyle ?? {}),
    },
    ...(normalizedOption.tooltip ?? {}),
  }

  normalizedOption.grid = normalizedOption.grid
    ? {
        top: normalizedOption.grid.top ?? 48,
        left: normalizedOption.grid.left ?? 40,
        right: normalizedOption.grid.right ?? 20,
        bottom: normalizedOption.grid.bottom ?? 40,
        containLabel: normalizedOption.grid.containLabel ?? true,
        ...normalizedOption.grid,
      }
    : {
        top: 48,
        left: 40,
        right: 20,
        bottom: 40,
        containLabel: true,
      }

  normalizedOption.xAxis = normalizeAxis(normalizedOption.xAxis)
  normalizedOption.yAxis = normalizeAxis(normalizedOption.yAxis)
  normalizedOption.series = normalizeSeries(normalizedOption.series ?? [])

  if (isPlainObject(normalizedOption.radar)) {
    normalizedOption.radar = {
      ...normalizedOption.radar,
      center: normalizedOption.radar.center ?? ['50%', '55%'],
      radius: normalizedOption.radar.radius ?? '62%',
      axisName: {
        color: 'rgba(255, 255, 255, 0.72)',
        ...(normalizedOption.radar.axisName ?? {}),
      },
      splitLine: {
        ...(normalizedOption.radar.splitLine ?? {}),
        lineStyle: {
          color: 'rgba(255, 255, 255, 0.18)',
          ...(normalizedOption.radar.splitLine?.lineStyle ?? {}),
        },
      },
      splitArea: {
        ...(normalizedOption.radar.splitArea ?? {}),
        areaStyle: {
          color: normalizedOption.radar.splitArea?.areaStyle?.color ?? [
            'rgba(255, 255, 255, 0.02)',
            'rgba(255, 255, 255, 0.05)',
          ],
          ...(normalizedOption.radar.splitArea?.areaStyle ?? {}),
        },
      },
      axisLine: {
        ...(normalizedOption.radar.axisLine ?? {}),
        lineStyle: {
          color: 'rgba(255, 255, 255, 0.18)',
          ...(normalizedOption.radar.axisLine?.lineStyle ?? {}),
        },
      },
      splitNumber: normalizedOption.radar.splitNumber ?? 4,
    }
  }

  return normalizedOption
}
