(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory()
  } else if (typeof define === "function" && define.amd) {
    define([], factory)
  } else {
    root.FHMundoSectores = factory()
  }
})(globalThis, function () {
  "use strict"

  function canonicalId(value) {
    if (Number.isSafeInteger(value)) return String(value)
    return typeof value === "string" ? value.trim() : ""
  }

  function readIds(values, ids) {
    if (!Array.isArray(values) && !(values instanceof Set)) return false
    let valid = true
    for (const value of values) {
      const id = canonicalId(value)
      if (id) ids.add(id)
      else valid = false
    }
    return valid
  }

  function validBounds(bounds) {
    if (!Array.isArray(bounds) || bounds.length !== 4) return false
    const [minX, minZ, maxX, maxZ] = bounds
    return [minX, minZ, maxX, maxZ].every(Number.isFinite) &&
      minX < maxX && minZ < maxZ
  }

  function distanceToSector([minX, minZ, maxX, maxZ], players) {
    let nearest = Infinity
    for (const { x, z } of players) {
      const dx = Math.max(minX - x, 0, x - maxX)
      const dz = Math.max(minZ - z, 0, z - maxZ)
      nearest = Math.min(nearest, Math.hypot(dx, dz))
      if (nearest === 0) break
    }
    return nearest
  }

  function selectStreamPlan(input) {
    const { sectors, players, readyIds = [], protectedIds = [],
      preloadRadius, keepRadius } = input ?? {}
    const ready = new Set()
    const occupied = new Set()
    const blockedPlan = () => ({
      load: [], keep: [...ready].sort(), release: [], blocked: true
    })

    if (!readIds(readyIds, ready) || !readIds(protectedIds, occupied) ||
        !Array.isArray(sectors) || !sectors.length ||
        !Array.isArray(players) || !players.length ||
        !Number.isFinite(preloadRadius) || preloadRadius < 0 ||
        !Number.isFinite(keepRadius) || keepRadius < preloadRadius) {
      return blockedPlan()
    }
    for (const player of players) {
      if (!Number.isFinite(player?.x) || !Number.isFinite(player?.z)) return blockedPlan()
    }

    const catalog = new Map()
    for (const sector of sectors) {
      const id = canonicalId(sector?.id)
      if (!id || !validBounds(sector.bounds)) return blockedPlan()
      const previous = catalog.get(id)
      if (previous && previous.some((value, i) => value !== sector.bounds[i])) {
        return blockedPlan()
      }
      catalog.set(id, sector.bounds)
    }
    for (const id of [...ready, ...occupied]) {
      if (!catalog.has(id)) return blockedPlan()
    }

    const missing = []
    const keep = []
    const release = []
    for (const [id, bounds] of catalog) {
      const distance = distanceToSector(bounds, players)
      if (ready.has(id)) {
        if (occupied.has(id) || distance <= keepRadius) keep.push(id)
        else release.push(id)
      } else if (occupied.has(id) || distance <= preloadRadius) {
        missing.push({ id, distance, protected: occupied.has(id) })
      }
    }

    // Conserva la cobertura anterior hasta completar la precarga de todos.
    if (missing.length) {
      missing.sort((a, b) => Number(b.protected) - Number(a.protected) ||
        a.distance - b.distance ||
        (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
      return { ...blockedPlan(), load: missing.map(item => item.id) }
    }
    return { load: [], keep: keep.sort(), release: release.sort(), blocked: false }
  }

  function clipHalfPlane(polygon, nx, nz) {
    const clipped = []
    function signedDistance([x, z]) {
      const distance = nx * x + nz * z
      // Incluye los puntos sobre el rayo pese al redondeo trigonométrico.
      const tolerance = 8 * Number.EPSILON * Math.hypot(x, z)
      return Math.abs(distance) <= tolerance ? 0 : distance
    }

    let previous = polygon[polygon.length - 1]
    let before = signedDistance(previous)
    for (const point of polygon) {
      const after = signedDistance(point)
      if ((before < 0) !== (after < 0)) {
        const t = before / (before - after)
        clipped.push([
          previous[0] + t * (point[0] - previous[0]),
          previous[1] + t * (point[1] - previous[1])
        ])
      }
      if (after >= 0) clipped.push(point)
      previous = point
      before = after
    }
    return clipped
  }

  function touchesDisk(polygon, radius) {
    const limit = radius * (1 + 8 * Number.EPSILON)
    let [ax, az] = polygon[polygon.length - 1]
    for (const [bx, bz] of polygon) {
      const dx = bx - ax
      const dz = bz - az
      const lengthSquared = dx * dx + dz * dz
      const t = lengthSquared === 0 ? 0 :
        Math.max(0, Math.min(1, -(ax * dx + az * dz) / lengthSquared))
      if (Math.hypot(ax + t * dx, az + t * dz) <= limit) return true
      ax = bx
      az = bz
    }
    return false
  }

  function viewTest({ x, z, dx, dz, halfAngle, far }, marginAngle, marginDistance) {
    const angle = Math.min(Math.PI / 2, halfAngle + marginAngle)
    const sin = Math.sin(angle)
    const cos = angle === Math.PI / 2 ? 0 : Math.cos(angle)
    return ([minX, minZ, maxX, maxZ]) => {
      if (minX <= x && x <= maxX && minZ <= z && z <= maxZ) return true
      const rectangle = [
        [minX - x, minZ - z], [maxX - x, minZ - z],
        [maxX - x, maxZ - z], [minX - x, maxZ - z]
      ]
      const first = clipHalfPlane(rectangle, dx * sin - dz * cos, dz * sin + dx * cos)
      if (!first.length) return false
      const polygon = clipHalfPlane(first, dx * sin + dz * cos, dz * sin - dx * cos)
      return polygon.length > 0 && touchesDisk(polygon, far + marginDistance)
    }
  }

  function selectViewPlan(input) {
    const { sectors, views, marginAngle = 0, marginDistance = 0 } = input ?? {}
    const invalid = { valid: false, visible: [], preload: [] }
    if (!Array.isArray(sectors) || !sectors.length || !Array.isArray(views) ||
        !Number.isFinite(marginAngle) || marginAngle < 0 ||
        !Number.isFinite(marginDistance) || marginDistance < 0) return invalid

    const players = []
    for (const view of views) {
      if (view?.role === "dm") continue
      if (view?.role !== "player") return invalid
      // dx y dz son la proyección XZ de getWorldDirection después de lookAt.
      const { x, z, dx, dz, halfAngle, far } = view
      if (![x, z, dx, dz, halfAngle, far].every(Number.isFinite)) return invalid
      const length = Math.hypot(dx, dz)
      if (!Number.isFinite(length) || !Number.isFinite(far + marginDistance) ||
          length <= 1e-6 || halfAngle <= 0 || halfAngle > Math.PI / 2 || far <= 0) {
        return invalid
      }
      const ray = { x, z, dx: dx / length, dz: dz / length, halfAngle, far }
      players.push({
        visible: viewTest(ray, 0, 0),
        preload: viewTest(ray, marginAngle, marginDistance)
      })
    }
    if (!players.length) return invalid

    const catalog = new Map()
    for (const sector of sectors) {
      const id = canonicalId(sector?.id)
      if (!id || !validBounds(sector.bounds)) return invalid
      const previous = catalog.get(id)
      if (previous && previous.some((value, i) => value !== sector.bounds[i])) return invalid
      catalog.set(id, sector.bounds)
    }

    const visible = []
    const preload = []
    for (const [id, bounds] of catalog) {
      if (players.some(player => player.visible(bounds))) {
        visible.push(id)
        preload.push(id)
      } else if (players.some(player => player.preload(bounds))) {
        preload.push(id)
      }
    }
    return { valid: true, visible: visible.sort(), preload: preload.sort() }
  }

  return { selectStreamPlan, selectViewPlan }
})
