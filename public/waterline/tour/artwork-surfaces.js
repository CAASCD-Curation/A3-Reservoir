export async function artworkSurfaces(gl, program, placements, parts, onUpload = () => {}) {
  const verticesPerMount = 6;
  const floatsPerVertex = 7;
  const imageMounts = placements.filter(mount => mount.dbId);
  const byDrawer = new Map();
  const groups = [];
  const locations = Object.fromEntries(['pos', 'n', 'col', 'owner', 'artUV'].map(name => [name, gl.getAttribLocation(program, name)]));
  const textured = gl.getUniformLocation(program, 'textured');
  const drawers = new Map(parts.filter(part => part.kind === 'drawer').map(part => [part.id, part]));
  const pages = [...new Set(imageMounts.map(m => m.page))];
  async function decode(page) {
    const image = new Image();
    image.src = new URL(typeof page==='string'?page:'./artworks-' + page + '.webp', import.meta.url);
    await image.decode();
    return image;
  }
  for (let start = 0; start < pages.length; start += 3) {
    const batch = pages.slice(start, start + 3);
    const images = await Promise.all(batch.map(decode));
    for (const [index, page] of batch.entries()) {
    const image = images[index];
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    let source=image;
    if(typeof page==='string'){
      const maxSize=gl.getParameter(gl.MAX_TEXTURE_SIZE);
      const power=size=>Math.min(maxSize,2**Math.ceil(Math.log2(size)));
      const canvas=document.createElement('canvas');
      canvas.width=power(image.width);canvas.height=power(image.height);
      const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0,canvas.width,canvas.height);source=canvas;
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    if ((source.width & (source.width-1))===0 && (source.height & (source.height-1))===0) gl.generateMipmap(gl.TEXTURE_2D);
    else gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);

    const records = imageMounts.filter(m => m.page === page);
    const vertices = new Float32Array(records.length * verticesPerMount * floatsPerVertex);
    const buffer = gl.createBuffer();
    records.forEach((record, index) => {
      const [left, top, right, bottom] = record.uv;
      const uv = [[left,top],[right,top],[right,bottom],[left,bottom]];
      const offset = index * verticesPerMount * floatsPerVertex;
      [0,1,2,0,2,3].forEach((corner, vertex) => {
        vertices.set([...record.corners[corner], ...uv[corner], record.partId & 255, Math.floor(record.partId/256)/255], offset + vertex * floatsPerVertex);
      });
      if (record.drawerId) {
        const closed = vertices.slice(offset, offset + verticesPerMount * floatsPerVertex);
        if (!byDrawer.has(record.drawerId)) byDrawer.set(record.drawerId, []);
          byDrawer.get(record.drawerId).push({buffer, offset, closed, moved: closed.slice(), delta: drawers.get(record.drawerId).delta});
      }
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.DYNAMIC_DRAW);
    groups.push({texture, buffer, count: records.length * verticesPerMount});
  }
    onUpload(batch.length);
    await new Promise(resolve => requestAnimationFrame(resolve));
  }
  return {
    draw() {
      gl.uniform1i(textured, 1);
      gl.disableVertexAttribArray(locations.n);
      gl.disableVertexAttribArray(locations.col);
      gl.enableVertexAttribArray(locations.artUV);
      for (const {texture,buffer,count} of groups) {
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        for (const [name, components, start] of [['pos',3,0],['artUV',2,3],['owner',1,5]]) {
          gl.vertexAttribPointer(locations[name], components, gl.FLOAT, false, floatsPerVertex*4, start*4);
        }
        // The high ID byte is supplied in the alpha component of col.
        gl.enableVertexAttribArray(locations.col);
        gl.vertexAttribPointer(locations.col, 1, gl.FLOAT, false, floatsPerVertex*4, 6*4);
        gl.drawArrays(gl.TRIANGLES, 0, count);
      }
      gl.disableVertexAttribArray(locations.artUV);
      gl.uniform1i(textured, 0);
    },
    move(id, fraction) {
      for (const mount of byDrawer.get(id) || []) {
      for (let v=0;v<verticesPerMount;v++) for (let a=0;a<3;a++) {
        const i=v*floatsPerVertex+a;
        mount.moved[i]=mount.closed[i]+mount.delta[a]*fraction;
      }
      gl.bindBuffer(gl.ARRAY_BUFFER,mount.buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER,mount.offset*4,mount.moved);
      }
    }
  };
}
