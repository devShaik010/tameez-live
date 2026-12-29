import { loadEnvConfig } from "@next/env";
loadEnvConfig(process.cwd());
import { products } from "../src/lib/catalog";
import { db, transaction } from "../src/server/db";

async function main(){
  if(process.env.NODE_ENV==='production' && process.env.ALLOW_SAMPLE_SEED!=='true')throw new Error('Sample inventory is for development. Set ALLOW_SAMPLE_SEED=true explicitly to seed a fresh production catalog.');
  await transaction(async client=>{
    await client.query('SELECT pg_advisory_xact_lock(74829302)');
    for(const p of products){
      const inserted=await client.query(`INSERT INTO products(id,slug,name,description,category,sport,price_paise,compare_at_paise,image,images,features,is_featured)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) ON CONFLICT(id) DO NOTHING RETURNING id`,
       [p.id,p.slug,p.name,p.description,p.category,p.sport,Math.round(p.price*100),p.originalPrice?Math.round(p.originalPrice*100):null,p.image,JSON.stringify(p.images),JSON.stringify(p.features),p.featured]);
      // Never overwrite edited products or replenish stock on a second seed.
      if(!inserted.rowCount)continue;
      for(const size of p.sizes){for(const color of p.colors){
        const sku=`${p.id}-${size}-${color.name}`.toUpperCase().replace(/[^A-Z0-9]+/g,'-');
        const v=await client.query('INSERT INTO variants(product_id,sku,size,color,color_hex,stock) VALUES($1,$2,$3,$4,$5,10) RETURNING id',[p.id,sku,size,color.name,color.hex]);
        await client.query("INSERT INTO stock_movements(variant_id,delta,reason,reference) VALUES($1,10,'Sample opening inventory','seed')",[v.rows[0].id]);
      }}
    }
  });
  console.log('Sample catalog seeded. Prices are paise; each NEW variant starts with 10 units. Existing data preserved.');
}
main().catch(error=>{console.error(error.message);process.exitCode=1;}).finally(()=>db.end());
