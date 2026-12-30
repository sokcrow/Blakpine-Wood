(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = factory();
  else if (typeof define === "function" && define.amd) define([], factory);
  else root.FHMundoHexMiniatura = factory();
})(typeof globalThis === "object" ? globalThis : this, function () {
  "use strict";

  function check(ok, field) {
    if (!ok) throw new RangeError("Miniatura inválida: " + field);
  }

  function create({ THREE, document, body, heroId }) {
    const tokens = new WeakMap();

    function releaseMiniature(group) {
      const resources = tokens.get(group);
      if (!resources) return;
      tokens.delete(group);
      for (const resource of resources) resource.dispose();
    }

    // Leer la pose sin actualizar las matrices, el esqueleto ni las banderas del actor.
    function worldMatrices() {
      const cache = new Map();
      function world(node) {
        if (cache.has(node)) return cache.get(node);
        const matrix = node.matrixAutoUpdate
          ? new THREE.Matrix4().compose(node.position, node.quaternion, node.scale)
          : node.matrix.clone();
        if (node.parent) matrix.premultiply(world(node.parent));
        check(matrix.elements.every(Number.isFinite), "matriz");
        cache.set(node, matrix);
        return matrix;
      }
      return world;
    }

    function bake(mesh, geometry, world) {
      const { position, skinIndex, skinWeight } = geometry.attributes;
      const { bones, boneInverses } = mesh.skeleton;
      check(bones.length && bones.length === boneInverses.length, "esqueleto");
      check(skinIndex?.itemSize === 4 && !skinIndex.normalized && skinIndex.count === position.count &&
        skinWeight?.itemSize === 4 && skinWeight.count === position.count, "atributos");
      // En r128 los getters de BufferAttribute devuelven el byte crudo.
      const bytes = skinWeight.normalized && skinWeight.array instanceof Uint8Array;
      check(bytes || skinWeight.array instanceof Float32Array, "formato de pesos");
      const palette = bones.map((bone, i) => new THREE.Matrix4().multiplyMatrices(world(bone), boneInverses[i]));
      const base = new THREE.Vector3(), point = new THREE.Vector3(), posed = new THREE.Vector3();
      for (let i = 0; i < position.count; i++) {
        base.fromBufferAttribute(position, i).applyMatrix4(mesh.bindMatrix);
        posed.set(0, 0, 0);
        let sum = 0;
        for (let j = 4 * i; j < 4 * i + 4; j++) {
          const index = skinIndex.array[j], raw = skinWeight.array[j];
          check(Number.isInteger(index) && index >= 0 && index < palette.length, "hueso");
          check(Number.isFinite(raw) && raw >= 0 && (bytes || raw <= 1), "peso");
          sum += raw;
          if (raw) posed.addScaledVector(point.copy(base).applyMatrix4(palette[index]), bytes ? raw / 255 : raw);
        }
        check(bytes ? sum === 255 : Math.abs(sum - 1) < 1e-5, "suma de pesos");
        position.setXYZ(i, posed.x, posed.y, posed.z);
      }
      geometry.deleteAttribute("skinIndex");
      geometry.deleteAttribute("skinWeight");
    }

    function ordinary(mesh) {
      const m = mesh.material;
      // Juego envuelve los materiales del héroe en el filtro gris. Al clonar
      // se conserva la pintura y se descarta el programa de la vista principal.
      return mesh.isMesh && !mesh.isInstancedMesh && mesh.geometry?.isBufferGeometry &&
        (m?.isMeshBasicMaterial || m?.isMeshLambertMaterial) && m.visible &&
        m.side !== THREE.BackSide && !m.wireframe &&
        (m.onBeforeCompile === THREE.Material.prototype.onBeforeCompile ||
          m.customProgramCacheKey().startsWith("gris") ||
          (m.isMeshLambertMaterial && m.customProgramCacheKey() === "mundo1false00"));
    }

    function makeMiniature({ id, appearanceKey }) {
      const root = body?.group, core = body?.meshes?.[0];
      check(heroId != null && id === heroId && appearanceKey === heroId, "héroe");
      check(root?.isGroup && core?.isSkinnedMesh && ordinary(core), "cuerpo");
      const world = worldMatrices(), origin = world(root);
      check(origin.determinant() !== 0, "origen");
      const local = origin.clone().invert();
      const group = new THREE.Group(), resources = new Set(), textures = new Map();
      tokens.set(group, resources);
      function own(resource) {
        resources.add(resource);
        return resource;
      }

      function copyMap(source) {
        if (textures.has(source)) return textures.get(source);
        const image = source.image;
        check(image?.width > 0 && image.height > 0 && source.isTexture, "imagen");
        const canvas = document.createElement("canvas");
        canvas.width = image.width;
        canvas.height = image.height;
        canvas.getContext("2d").drawImage(image, 0, 0);
        const texture = own(new THREE.Texture()).copy(source);
        texture.image = canvas;
        texture.needsUpdate = true;
        textures.set(source, texture);
        return texture;
      }

      function capture(mesh) {
        const geometry = own(new THREE.BufferGeometry()).copy(mesh.geometry);
        const pos = geometry.attributes.position;
        check(pos?.itemSize === 3 && pos.count > 0 && pos.array instanceof Float32Array, "posición");
        const transform = new THREE.Matrix4().multiplyMatrices(local, world(mesh));
        if (mesh === core) {
          bake(mesh, geometry, world);
          // En modo attached Three actualiza bindMatrixInverse al dibujar.
          const inverse = mesh.bindMode === "attached" ? world(mesh).clone().invert() : mesh.bindMatrixInverse;
          transform.multiply(inverse);
        }
        pos.applyMatrix4(transform);
        check(pos.array.every(Number.isFinite), "vértices");
        geometry.computeBoundingBox();
        const box = geometry.boundingBox;
        if (Math.max(...box.min.toArray().map(Math.abs), ...box.max.toArray().map(Math.abs),
          ...box.getSize(new THREE.Vector3()).toArray()) >= 3) {
          check(mesh !== core, "escala");
          resources.delete(geometry);
          geometry.dispose();
          return;
        }
        check(mesh !== core || box.max.y > box.min.y, "altura");
        geometry.computeVertexNormals();
        geometry.computeBoundingSphere();
        const material = own(mesh.material.clone());
        material.skinning = false;
        for (const key of Object.keys(material)) {
          if (material[key]?.isTexture) material[key] = copyMap(material[key]);
        }
        const copy = new THREE.Mesh(geometry, material);
        copy.name = mesh.name;
        copy.renderOrder = mesh.renderOrder;
        group.add(copy);
      }

      try {
        let found = false;
        root.traverseVisible(node => {
          if (node === core) {
            capture(core);
            found = true;
          } else if (!node.isSkinnedMesh && ordinary(node)) {
            capture(node);
          }
        });
        check(found, "cuerpo visible");
        return group;
      } catch (error) {
        releaseMiniature(group);
        throw error;
      }
    }

    return Object.freeze({ makeMiniature, releaseMiniature });
  }

  return Object.freeze({ create });
});
