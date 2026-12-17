import {createHash} from 'node:crypto';
import {readdir,readFile} from 'node:fs/promises';

const readJSON = async path => JSON.parse(await readFile(path,'utf8'));
const manifestBytes = await readFile('docs/PUBLIC_ASSET_MANIFEST.json');
const manifest = JSON.parse(manifestBytes);
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const expected = new Set(manifest.files.map(file=>file.path));
const seen = new Set();
for (const entry of await readdir('public',{recursive:true,withFileTypes:true})) {
  if (entry.isSymbolicLink()) throw new Error('Unexpected public symlink');
  if (!entry.isFile()) continue;
  const separator = process.platform === 'win32' ? '\\' : '/';
  const path = [entry.parentPath,entry.name].join(separator).split(separator).join('/');
  if (!expected.has(path)) throw new Error(`Unlisted public asset: ${path}`);
  seen.add(path);
}
if(seen.size!==expected.size) throw new Error('A manifest asset is missing');
for(const file of manifest.files){
  const bytes=await readFile(file.path);
  if(bytes.length!==file.bytes||digest(bytes)!==file.sha256) throw new Error(`Asset checksum mismatch: ${file.path}`);
}
if(process.argv.includes('--approved')){
  const approval=await readJSON('release-approval.json').catch(error=>{
    throw new Error('Create the owner-approved release-approval.json before deployment.',{cause:error});
  });
  if(approval.approved!==true||approval.publicManifestSha256!==digest(manifestBytes)||
    !['public','private'].includes(approval.repositoryVisibility)||
    ![approval.softwareLicense,approval.dataLicense,approval.modelExportTerms,approval.approvedBy].every(value=>typeof value==='string'&&value.trim())){
    throw new Error('Owner approval and license decisions are required for this manifest');
  }
}
console.log(`Verified ${seen.size} static candidates, manifest SHA-256 ${digest(manifestBytes)}`);
