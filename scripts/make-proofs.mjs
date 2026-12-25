// Builds all proof artifacts for the demo, using a shared depth-4 Merkle tree
// with two real leaves so each app gets valid, DISTINCT proofs:
//   leaf 0 -> nullifier N1 (used for the replay test)
//   leaf 1 -> nullifier N2 (used, unused, for the recipient-swap test)
// Proofs are made with BOTH keys: finished (for the protected app) and
// unfinished (for the broken app), plus one forged proof for attack 3.
import { groth16 } from "snarkjs";
import { buildBn128 } from "ffjavascript";
import { buildPoseidon } from "circomlibjs";
import fs from "fs";
const B="build";
const HONEST=42680236958715625850477149814626771372273180920799113099561801536962681897n, THIEF=125582351998593521895409244956466878826535299896057937023995620096924115607n;
const save=(n,o)=>fs.writeFileSync(`${B}/${n}`,JSON.stringify(o,(k,v)=>typeof v==="bigint"?v.toString():v));

const poseidon=await buildPoseidon("bn128");const F=poseidon.F;const H=(a)=>F.toObject(poseidon(a));
const LEVELS=4, SIZE=1<<LEVELS, ZERO=0n;
// two real leaves
const leaves=[{n:111222333n,s:444555666n},{n:777888999n,s:123123123n}].map(x=>({...x,c:H([x.n,x.s])}));
const tree=new Array(SIZE).fill(ZERO);
tree[0]=leaves[0].c; tree[1]=leaves[1].c;
// build layers
let layer=tree.slice(), layers=[layer];
for(let l=0;l<LEVELS;l++){const next=[];for(let i=0;i<layer.length;i+=2)next.push(H([layer[i],layer[i+1]]));layers.push(next);layer=next;}
const root=layers[LEVELS][0];
function path(index){const pe=[],pi=[];let idx=index;for(let l=0;l<LEVELS;l++){const sib=idx^1;pe.push(layers[l][sib]);pi.push(idx&1);idx>>=1;}return {pathElements:pe,pathIndices:pi};}

async function prove(zkey, leafIdx, recipient){
  const lf=leaves[leafIdx], p=path(leafIdx);
  const input={root, nullifierHash:H([lf.n]), recipient, nullifier:lf.n, secret:lf.s, pathElements:p.pathElements, pathIndices:p.pathIndices};
  const {proof,publicSignals}=await groth16.fullProve(input,`${B}/withdraw_js/withdraw.wasm`,`${B}/${zkey}.zkey`);
  return {proof,publicSignals};
}
const g1Hex=(pt)=>Buffer.concat([pt[0],pt[1]].map(x=>Buffer.from(BigInt(x).toString(16).padStart(64,"0"),"hex"))).toString("hex");
const g2Hex=(pt)=>Buffer.concat([pt[0][1],pt[0][0],pt[1][1],pt[1][0]].map(x=>Buffer.from(BigInt(x).toString(16).padStart(64,"0"),"hex"))).toString("hex");
const enc=(p)=>({a:g1Hex(p.pi_a),b:g2Hex(p.pi_b),c:g1Hex(p.pi_c)});

const vkFin=JSON.parse(fs.readFileSync(`${B}/finished.vk.json`));
const vkUnf=JSON.parse(fs.readFileSync(`${B}/unfinished.vk.json`));
console.log("shared root:",root.toString());
for(const [name,zkey,leaf,vk] of [["fin_A","finished",0,vkFin],["fin_B","finished",1,vkFin],["unf_A","unfinished",0,vkUnf],["unf_B","unfinished",1,vkUnf]]){
  const {proof,publicSignals}=await prove(zkey,leaf,HONEST);
  const ok=await groth16.verify(vk,publicSignals,proof);
  console.log(name.padEnd(6),"verifies:",ok,"| nullifier",publicSignals[1].slice(0,12));
  save(`${name}.sor.json`,enc(proof)); save(`${name}.public.json`,publicSignals);
}
// forged proof for the unfinished vk, paying THIEF
const curve=await buildBn128();const G1=curve.G1;
const toG1=(p)=>G1.fromObject([BigInt(p[0]),BigInt(p[1]),BigInt(p[2]??1)]);
const fromG1=(P)=>{const a=G1.toObject(G1.toAffine(P));return [a[0].toString(),a[1].toString(),"1"];};
const fPub=[root.toString(),"999888777",THIEF.toString()];
let vkx=toG1(vkUnf.IC[0]);for(let i=0;i<3;i++)vkx=G1.add(vkx,G1.timesScalar(toG1(vkUnf.IC[i+1]),BigInt(fPub[i])));
const forged={pi_a:fromG1(toG1(vkUnf.vk_alpha_1)),pi_b:[vkUnf.vk_beta_2[0],vkUnf.vk_beta_2[1],["1","0"]],pi_c:fromG1(G1.neg(vkx)),protocol:"groth16",curve:"bn128"};
console.log("forged verifies on unfinished:",await groth16.verify(vkUnf,fPub,forged));
save("forged.sor.json",enc(forged)); save("forged.public.json",fPub);
fs.writeFileSync(`${B}/root.txt`,root.toString());
await curve.terminate();
