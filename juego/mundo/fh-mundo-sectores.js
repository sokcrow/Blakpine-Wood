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
      const limit = (far + marginDistance) * (1 + 16 * Number.EPSILON)
      const ax = Math.max(minX - x, 0, x - maxX)
      const az = Math.max(minZ - z, 0, z - maxZ)
      if (Math.hypot(ax, az) > limit) return false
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
    const sameMargins = marginAngle === 0 && marginDistance === 0
    for (const [id, bounds] of catalog) {
      if (players.some(player => player.visible(bounds))) {
        visible.push(id)
        preload.push(id)
      } else if (!sameMargins && players.some(player => player.preload(bounds))) {
        preload.push(id)
      }
    }
    return { valid: true, visible: visible.sort(), preload: preload.sort() }
  }

  function createSectorGrid(o) {
    const fail = reason => ({ ok: false, reason })
    const { worldId, nodeId, revision, scale, sectorMeters, population,
      householdOccupancy, wallPolygon } = o ?? {}
    if (![worldId, nodeId, revision].every(id => typeof id === "string" && id.trim()) ||
        !Number.isFinite(scale) || scale <= 0 ||
        !Number.isFinite(sectorMeters) || sectorMeters <= 0 ||
        !Number.isSafeInteger(population) || population < 0 ||
        !Number.isFinite(householdOccupancy) || householdOccupancy <= 0) {
      return fail("invalid_parameters")
    }

    // Solo rectángulos alineados con XZ, recorridos en cualquiera de los dos sentidos.
    if (!Array.isArray(wallPolygon) || wallPolygon.length !== 4) return fail("unsupported_wall")
    const xs = new Set()
    const zs = new Set()
    for (const point of wallPolygon) {
      if (!Array.isArray(point) || point.length !== 2 ||
          !Number.isFinite(point[0]) || !Number.isFinite(point[1]) ||
          Math.max(Math.abs(point[0]), Math.abs(point[1])) > scale / 2) {
        return fail("unsupported_wall")
      }
      xs.add(point[0])
      zs.add(point[1])
    }
    if (xs.size !== 2 || zs.size !== 2 ||
        new Set(wallPolygon.map(point => point.join(","))).size !== 4 ||
        wallPolygon.some(([x, z], i) => {
          const next = wallPolygon[(i + 1) % 4]
          return x !== next[0] && z !== next[1]
        })) return fail("unsupported_wall")

    const minX = Math.min(...xs)
    const minZ = Math.min(...zs)
    const maxX = Math.max(...xs)
    const maxZ = Math.max(...zs)
    const area = (maxX - minX) * (maxZ - minZ)
    if (!Number.isFinite(area) || area <= 0) return fail("unsupported_wall")
    const nX = Math.ceil((maxX - minX) / sectorMeters)
    const nZ = Math.ceil((maxZ - minZ) / sectorMeters)
    const demand = Math.ceil(population / householdOccupancy)
    if (!Number.isSafeInteger(nX * nZ) || !nX || !nZ || !Number.isSafeInteger(demand)) {
      return fail("invalid_size")
    }

    const id = (x, z) => x + ":" + z
    const key = (x, z) => JSON.stringify([worldId, nodeId, revision, x, z])
    const sectors = []
    const neighbors = []
    const shares = []
    let left = demand
    for (let z = 0; z < nZ; z++) {
      for (let x = 0; x < nX; x++) {
        const lo = [minX + x * sectorMeters, minZ + z * sectorMeters]
        const hi = [Math.min(maxX, minX + (x + 1) * sectorMeters),
          Math.min(maxZ, minZ + (z + 1) * sectorMeters)]
        const cellArea = (hi[0] - lo[0]) * (hi[1] - lo[1])
        if (!(cellArea > 0)) return fail("invalid_precision")
        const exact = demand * (cellArea / area)
        const homesDemand = Math.floor(exact)
        const sector = { id: id(x, z), key: key(x, z), x, z, lo, hi, area: cellArea, homesDemand }
        sectors.push(sector)
        shares.push({ sector, remainder: exact - homesDemand })
        left -= homesDemand

        // Cada borde compartido se registra una sola vez.
        for (const [u, v] of [[x + 1, z], [x, z + 1]]) {
          if (u >= nX || v >= nZ) continue
          const boundary = u !== x ? [[hi[0], lo[1]], [...hi]] : [[lo[0], hi[1]], [...hi]]
          neighbors.push({
            id: JSON.stringify([sector.key, key(u, v)].sort()),
            from: sector.id, to: id(u, v), boundary
          })
        }
      }
    }

    // Reparte los hogares restantes por mayor residuo, con desempate en orden de recorrido.
    if (left < 0 || left > sectors.length) return fail("invalid_precision")
    shares.sort((a, b) => b.remainder - a.remainder)
    for (let i = 0; i < left; i++) shares[i].sector.homesDemand++
    return {
      ok: true, coordinateSystem: "global XZ metres", scale, area, demand,
      dimensions: [nX, nZ], sectors, neighbors
    }
  }

  // Busca el primer extremo superior mayor que la coordenada. Solo la
  // última celda incluye su extremo superior. Se usan los límites en metros.
  function sectorAxisIndex(sectors, count, stride, axis, value) {
    let low = 0
    let high = count - 1
    while (low < high) {
      const mid = Math.floor((low + high) / 2)
      if (value < sectors[mid * stride].hi[axis]) high = mid
      else low = mid + 1
    }
    return low
  }

  // grid de createSectorGrid, catálogo global de { parcelId, globalIndex, x, z }
  // en metros e IDs solicitados (Array o Set). Rechaza el plan completo ante
  // entradas inválidas. Conserva referencias en orden de catálogo y sectores
  // en orden de grid, incluso los solicitados sin parcelas. total es lógico.
  function selectMaterializationPlan(input) {
    const { grid, catalog, requestedIds } = input ?? {}
    const invalid = { valid: false, total: 0, sectors: [] }
    const requested = new Set()
    if (grid?.ok !== true || grid.coordinateSystem !== "global XZ metres" ||
        !Array.isArray(grid.dimensions) || grid.dimensions.length !== 2 ||
        !Array.isArray(grid.sectors) || !Array.isArray(catalog) ||
        !readIds(requestedIds, requested)) return invalid

    const { dimensions: [width, height], sectors } = grid
    if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) ||
        width < 1 || height < 1 || width * height !== sectors.length) return invalid

    const selected = new Map()
    for (let i = 0; i < sectors.length; i++) {
      const x = i % width
      const z = Math.floor(i / width)
      const { id, lo, hi } = sectors[i] ?? {}
      if (id !== x + ":" + z || sectors[i].x !== x || sectors[i].z !== z ||
          !Array.isArray(lo) || lo.length !== 2 || !Array.isArray(hi) ||
          hi.length !== 2 || !validBounds([...lo, ...hi])) return invalid
      const column = sectors[x]
      const row = sectors[i - x]
      if (lo[0] !== column.lo[0] || hi[0] !== column.hi[0] ||
          lo[1] !== row.lo[1] || hi[1] !== row.hi[1] ||
          (x && lo[0] !== sectors[i - 1].hi[0]) ||
          (z && lo[1] !== sectors[i - width].hi[1])) return invalid
      if (requested.has(id)) selected.set(id, { id, parcels: [] })
    }
    if (selected.size !== requested.size) return invalid

    const parcelIds = new Set()
    const indices = new Set()
    const [minX, minZ] = sectors[0].lo
    const [maxX, maxZ] = sectors[sectors.length - 1].hi
    for (const parcel of catalog) {
      const { parcelId, globalIndex, x, z } = parcel ?? {}
      const id = canonicalId(parcelId)
      if (!id || parcelIds.has(id) || !Number.isSafeInteger(globalIndex) ||
          globalIndex < 0 || indices.has(globalIndex) ||
          !Number.isFinite(x) || !Number.isFinite(z) ||
          x < minX || x > maxX || z < minZ || z > maxZ) return invalid
      parcelIds.add(id)
      indices.add(globalIndex)

      const column = sectorAxisIndex(sectors, width, 1, 0, x)
      const row = sectorAxisIndex(sectors, height, width, 1, z)
      selected.get(sectors[row * width + column].id)?.parcels.push(parcel)
    }
    return { valid: true, total: catalog.length, sectors: [...selected.values()] }
  }

  return { selectStreamPlan, selectViewPlan, createSectorGrid, selectMaterializationPlan }
})
