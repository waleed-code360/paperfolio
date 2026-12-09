// Assemble a PDF from browser-encoded, opaque RGB JPEG pages. Offsets count bytes.
export function makePdf(pages) {
  if (!pages.length) throw new Error('Add an image first.');
  const chunks = [], offsets = [0], enc = new TextEncoder();
  let length = 0;
  function put(value) {
    const bytes = typeof value === 'string' ? enc.encode(value) : value;
    chunks.push(bytes); length += bytes.length;
  }
  function obj(id, body) { offsets[id] = length; put(id + ' 0 obj\n'); put(body); }
  put('%PDF-1.4\n'); put(new Uint8Array([37,200,201,202,203,10]));
  obj(1,'<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  obj(2,'<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>\nendobj\n');
  pages.forEach(({jpeg,w,h,pw,ph,margin},i)=>{
    const id=3+i*3, scale=Math.min((pw-2*margin)/w,(ph-2*margin)/h);
    const dw=w*scale, dh=h*scale;
    const matrix=[dw,0,0,dh,(pw-dw)/2,(ph-dh)/2].map(n=>n.toFixed(3)).join(' ');
    const stream='q '+matrix+' cm /Photo Do Q\n';
    obj(id,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+pw+' '+ph+'] /Resources << /XObject << /Photo '+(id+1)+' 0 R >> >> /Contents '+(id+2)+' 0 R >>\nendobj\n');
    obj(id+1,'<< /Type /XObject /Subtype /Image /Width '+w+' /Height '+h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.length+' >>\nstream\n');
    put(jpeg); put('\nendstream\nendobj\n');
    obj(id+2,'<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream\nendobj\n');
  });
  const start=length;
  put('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');
  offsets.slice(1).forEach(n=>put(String(n).padStart(10,'0')+' 00000 n \n'));
  put('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n');
  return new Blob(chunks,{type:'application/pdf'});
}
