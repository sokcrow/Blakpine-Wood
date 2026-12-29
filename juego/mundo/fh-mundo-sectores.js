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

  return { selectStreamPlan }
})
