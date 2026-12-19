import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSeoIdentity, identityUrl, seoIdentityTransform, clientMetadataScript, isPublishedProductImage, shouldIndexPublishedImage, productRouteMetadata, registerPublishedProductImages, handleCanonicalHostRedirect, verifiedBrandProfiles, brandDescription } from './metadata.mjs';
import { Readable } from 'node:stream';
import { sitemapXml, createSeoSitemap, productImageUrls } from './sitemap.mjs';
import publishedImages from './published-product-images.json' with {type:'json'};
import {runInNewContext} from 'node:vm';

test('verified HIDI brand identity is consistent across retained head graphs without changing product facts or visible markup',()=>{
  const org={'@type':'Organization','@id':'https://thehidi.com/#organization',name:'HIDI',url:'https://thehidi.com/',logo:'https://thehidi.com/assets/images/hidi-logo.png'};
  const site={'@type':'WebSite',name:'HIDI',url:'https://thidigk.thehidi.com/'};
  const product={'@type':'Product',name:'Actual garment',description:'Approved garment facts',image:'https://images.example/garment.jpg',offers:{price:'1490',priceCurrency:'INR'}};
  const unrelated={'@type':'Organization',name:'Other company',url:'https://other.example/',logo:'https://other.example/logo.png'};
  const body='<body><h1>Original brand story</h1><button>Add to Bag</button></body>';
  for(const graph of [[org,site,product,unrelated],{'@context':'https://schema.org','@graph':[org,site,product,unrelated]}]) {
    const input='<head><script type="application/ld+json">'+JSON.stringify(graph)+'</script></head>'+body;
    const output=normalizeSeoIdentity(input,'/about');
    const result=JSON.parse(output.match(/application\/ld\+json">(.*?)<\/script>/)[1]);
    const values=Array.isArray(result)?result:result['@graph'];
    assert.equal(values[0].logo,'https://hidiindia.com/brand/hidi-logo-header.svg');
    assert.deepEqual(values[0].sameAs,verifiedBrandProfiles);
    assert.equal(values[0].alternateName,'HIDI India');
    assert.equal(values[0].description,brandDescription);
    assert.equal(values[1].name,'HIDI India'); assert.deepEqual(values[1].alternateName,['HIDI','hidiindia.com']); assert.equal(values[0].telephone,'+917093709353'); assert.equal(values[0].address.addressCountry,'IN');
    assert.deepEqual(values[2],product);assert.deepEqual(values[3],unrelated);
    assert.equal(output.slice(output.indexOf('<body>')),body);
    assert.equal(normalizeSeoIdentity(output,'/about'),output);
  }
  const siteWithAliases={...site,url:'https://hidiindia.com/',alternateName:['HiDi']};
  const input='<head><script type="application/ld+json">'+JSON.stringify(siteWithAliases)+'</script></head>';
  const result=JSON.parse(normalizeSeoIdentity(input).match(/application\/ld\+json">(.*?)<\/script>/)[1]);
  assert.deepEqual(result.alternateName,['HiDi','HIDI','hidiindia.com']);
});

test('brand graph correction survives client hydration while retaining framework nodes and body graph bytes',()=>{
  const node={textContent:JSON.stringify({'@graph':[{'@type':'Organization',name:'HIDI',url:'https://hidiindia.com/',logo:'https://hidiindia.com/assets/images/hidi-logo.png'},{'@type':'WebSite',name:'HIDI',url:'https://hidiindia.com/'}]})};
  const body={textContent:node.textContent},bodyBefore=body.textContent;
  const robots={name:'robots',content:'index, follow'},events={};
  const document={title:'About HIDI | HIDI',documentElement:{},head:{contains:n=>n===node,querySelectorAll:selector=>selector.includes('robots')?[robots]:[]},querySelectorAll:()=>[node,body],addEventListener:()=>{}};
  const location={pathname:'/lookbook'},window={addEventListener:(event,fn)=>events[event]=fn};
  runInNewContext(clientMetadataScript.replace(/^<script[^>]*>|<\/script>$/g,''),{document,window,location,queueMicrotask:fn=>fn(),MutationObserver:class{observe(){}}});
  const check=()=>{const graph=JSON.parse(node.textContent)['@graph'];assert.equal(graph[0].logo,'https://hidiindia.com/brand/hidi-logo-header.svg');assert.deepEqual(graph[0].sameAs,verifiedBrandProfiles);assert.equal(graph[0].alternateName,'HIDI India');assert.equal(graph[0].description,brandDescription);assert.equal(graph[1].name,'HIDI India'); assert.deepEqual(graph[1].alternateName,['HIDI','hidiindia.com']);};
  check();assert.equal(body.textContent,bodyBefore);location.pathname='/about';node.textContent=JSON.stringify({'@type':'WebSite',name:'HIDI',url:'https://hidiindia.com/'});events.popstate();
  assert.deepEqual(JSON.parse(node.textContent).alternateName,['HIDI','hidiindia.com']);
  assert.deepEqual(JSON.parse(body.textContent)['@graph'][1].alternateName,['HIDI','hidiindia.com']);
});

test('streamed Lookbook body keeps its existing brand graph exact while new head signals are reconciled',async()=>{
  const graph={'@graph':[{'@type':'Organization',name:'HIDI',url:'https://hidiindia.com/',logo:'https://hidiindia.com/assets/images/hidi-logo.png'},{'@type':'WebSite',name:'HIDI',url:'https://hidiindia.com/'}]};
  const body='<body><h1>Lookbook</h1><script type="application/ld+json">'+JSON.stringify(graph)+'</script><p>Retained editorial body</p></body>';
  for(const pathname of [undefined,'/lookbook','/cart','/unknown']) {
    const stream=Readable.from([body.slice(0,45),body.slice(45,150),body.slice(150)]).pipe(seoIdentityTransform(pathname));
    let result='';for await(const chunk of stream)result+=chunk.toString();
    assert.equal(result,body);
  }
  const stream=Readable.from([body.slice(0,45),body.slice(45,150),body.slice(150)]).pipe(seoIdentityTransform('/about'));
  let result='';for await(const chunk of stream)result+=chunk.toString();
  const changed=JSON.parse(result.match(/application\/ld\+json">(.*?)<\/script>/)[1]);
  assert.deepEqual(changed['@graph'][1].alternateName,['HIDI','hidiindia.com']);
  assert.deepEqual(changed['@graph'][0].sameAs,verifiedBrandProfiles);
  assert.equal(changed['@graph'][0].alternateName,'HIDI India');
  assert.equal(changed['@graph'][0].description,brandDescription);
  assert.equal(result.replace(/(<script[^>]*>)[\s\S]*?(<\/script>)/,'$1JSON$2'),body.replace(/(<script[^>]*>)[\s\S]*?(<\/script>)/,'$1JSON$2'));
});

test('Lookbook directive survives client rendering and navigation without changing private/error directives',()=>{
  const robots={content:'index, follow'},events={};
  const document={title:'Lookbook | HIDI',documentElement:{},
    head:{querySelectorAll:selector=>['meta[name="robots"]','meta[name="robots"],meta[name="googlebot"]'].includes(selector)?[robots]:[]},
    querySelectorAll:()=>[],addEventListener:()=>{}};
  const location={pathname:'/lookbook'};
  const window={addEventListener:(event,fn)=>events[event]=fn};
  const sandbox={document,window,location,queueMicrotask:fn=>fn(),MutationObserver:class{observe(){}}};
  runInNewContext(clientMetadataScript.replace(/^<script[^>]*>|<\/script>$/g,''),sandbox);
  assert.equal(robots.content,'noindex, follow');
  location.pathname='/collections/all';events.popstate();
  assert(robots.content.startsWith('index, follow'));
  location.pathname='/cart';events.popstate();assert.equal(robots.content,'noindex, nofollow, noarchive');
  location.pathname='/lookbook';document.title='404: Not found';events.popstate();
  assert.equal(robots.content,'noindex, nofollow, noarchive');
});

test('Google-specific noindex cannot veto approved public pages; previews, unknown pages and errors retain restrictions',()=>{
  const head='<head><title>Collection | HIDI</title><meta name="robots" content="index, follow"><meta name="googlebot" content="noindex, nofollow, max-image-preview:large"></head>';
  const body='<body><h1>All Products</h1><button>Add to Bag</button><script>window.commerceUnchanged=true</script></body>';
  for(const path of ['/','/collections/all','/collections/work-wear','/products/published-style']) {
    const result=normalizeSeoIdentity(head+body,path);
    assert.match(result,/<meta name="googlebot" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">/);
    assert.equal(result.slice(result.indexOf('<body>')),body);
    assert.equal(normalizeSeoIdentity(result,path),result);
  }
  for(const path of [undefined,'/cart','/checkout','/account','/collections/unknown']) {
    assert.equal(normalizeSeoIdentity(head+body,path),head+body);
  }
  const missing=(head+body).replace('Collection | HIDI','404: Not found');
  assert.equal(normalizeSeoIdentity(missing,'/collections/all'),missing);
  const deferred=normalizeSeoIdentity(head+body,'/lookbook');
  assert.match(deferred,/<meta name="googlebot" content="noindex, follow">/);
});

test('Google-specific directives follow public, private and deferred client navigation without replacing framework nodes',()=>{
  const robots={content:'index, follow'},googlebot={content:'noindex, nofollow'},events={};
  const document={title:'Collection | HIDI',documentElement:{},head:{querySelectorAll:selector=>{
    if(selector==='meta[name="robots"]')return [robots];
    if(selector==='meta[name="robots"],meta[name="googlebot"]')return [robots,googlebot];
    return [];
  }},querySelectorAll:()=>[],addEventListener:()=>{}};
  const location={pathname:'/products/published-style'},window={addEventListener:(event,fn)=>events[event]=fn};
  runInNewContext(clientMetadataScript.replace(/^<script[^>]*>|<\/script>$/g,''),{document,window,location,queueMicrotask:fn=>fn(),MutationObserver:class{observe(){}}});
  assert.equal(googlebot.content,robots.content);assert(googlebot.content.startsWith('index, follow'));
  location.pathname='/cart';events.popstate();assert.equal(googlebot.content,'noindex, nofollow, noarchive');
  location.pathname='/lookbook';events.popstate();assert.equal(googlebot.content,'noindex, follow');
  document.title='404: Not found';events.popstate();assert.equal(googlebot.content,'noindex, nofollow, noarchive');
});

test('cached navigation restores a missing general directive without removing framework nodes or altering unknown routes',()=>{
  const nodes=[],events={};
  const document={title:'Product | HIDI',documentElement:{},head:{
    querySelectorAll:selector=>selector==='meta[name="robots"]'?nodes.filter(n=>n.name==='robots'):
      selector==='meta[name="robots"],meta[name="googlebot"]'?nodes:[],
    appendChild:node=>nodes.push(node)},
    createElement:tag=>{assert.equal(tag,'meta');return {name:'',content:''};},
    querySelectorAll:()=>[],addEventListener:()=>{}};
  const location={pathname:'/products/published-style'},window={addEventListener:(event,fn)=>events[event]=fn};
  runInNewContext(clientMetadataScript.replace(/^<script[^>]*>|<\/script>$/g,''),{document,window,location,queueMicrotask:fn=>fn(),MutationObserver:class{observe(){}}});
  assert.equal(nodes.length,1);assert.equal(nodes[0].name,'robots');assert(nodes[0].content.startsWith('index, follow'));
  const retained=nodes[0];location.pathname='/cart';events.popstate();assert.equal(nodes[0],retained);assert.equal(retained.content,'noindex, nofollow, noarchive');
  nodes.length=0;location.pathname='/lookbook';events.popstate();assert.equal(nodes[0].content,'noindex, follow');
  nodes.length=0;location.pathname='/unknown-route';events.popstate();assert.equal(nodes.length,0);
});

test('only SEO identity fields change; garment facts, schema vocabulary and visible body stay exact', () => {
  const graph = {'@context':'https://schema.org','@type':'Product',url:'https://thidigk.thehidi.com/products/test',name:'Actual dress',description:'thehidi.com',offers:{url:'https://thehidi.com/products/test',price:'1490',availability:'https://schema.org/InStock'},image:['https://thidigk.thehidi.com/media/a.jpg','https://images.example/a.jpg']};
  const body='<body><img src="https://thidigk.thehidi.com/media/a.jpg"><button>Add to cart</button><script>window.unchanged=true</script></body>';
  const html='<head><meta property="og:image" content="https://thehidi.com/hero.jpg"><script type="application/ld+json">'+JSON.stringify(graph)+'</script></head>'+body;
  const result=normalizeSeoIdentity(html);
  assert.equal(result.slice(result.indexOf('<body>')),body);
  const schema=JSON.parse(result.match(/application\/ld\+json">(.*?)<\/script>/)[1]);
  assert.equal(schema.url,'https://hidiindia.com/products/test');
  assert.equal(schema.offers.price,graph.offers.price);
  assert.equal(schema.offers.availability,graph.offers.availability);
  assert.equal(schema.description,graph.description);
  assert.equal(schema.image[1],graph.image[1]);
  assert(result.includes('content="https://hidiindia.com/hero.jpg"'));
  assert.equal(normalizeSeoIdentity(result),result);
});
test('unrelated and malicious lookalike URLs retain their original meaning',()=>{
  for(const url of ['https://thehidi.com.evil.example/x','https://schema.org/InStock','https://example.com/x','javascript:alert(1)','/media/a.jpg']) assert.equal(identityUrl(url),url);
});
test('homepage and collection search/social fields change together; creative body and commerce scripts stay byte-identical',()=>{
  const body='<body><h1>Wear the feeling.</h1><button>Shop Now</button><script type="application/json">{"price":1199,"available":4}</script></body>';
  const head='<head><title>HIDI — Wear the feeling.</title><meta name="description" content="Old"><meta property="og:title" content="Old"><meta name="twitter:title" content="Old"><meta property="og:description" content="Old"><meta name="twitter:description" content="Old"><meta name="robots" content="index, follow"></head>';
  const changed=normalizeSeoIdentity(head+body,'/');
  assert.equal(changed.slice(changed.indexOf('<body>')),body);
  assert(changed.includes('<title>Latest Women Indian Wear Online | HIDI India</title>'));
  assert.equal((changed.match(/Latest Women Indian Wear Online \| HIDI India/g)||[]).length,3);
  assert.equal((changed.match(/Shop latest women indian wear online at HIDI India\./g)||[]).length,3);
  assert(changed.includes('<meta name="robots" content="index, follow">'));
  assert.equal(normalizeSeoIdentity(changed,'/'),changed);
  const duplicate=normalizeSeoIdentity(head.replace('</head>','<meta name="description" content="Duplicate"></head>')+body,'/');
  assert.equal((duplicate.match(/name="description"/g)||[]).length,2,'Retained head structure is preserved');
  assert(!duplicate.includes('content="Duplicate"'),'Every retained description uses the same route definition');
  const duplicateTitle=normalizeSeoIdentity(head.replace('</head>','<title>Previous destination</title></head>')+body,'/collections/all');
  assert.equal((duplicateTitle.match(/<title>/g)||[]).length,2,'Retained title nodes remain present');
  assert(!duplicateTitle.includes('Previous destination'),'Every retained title uses the destination definition');
  const collection=normalizeSeoIdentity(head+body,'/collections/all');
  assert(collection.includes('Women’s Kurta Sets &amp; Indian Wear | HIDI India'));
  const about=normalizeSeoIdentity(head+body,'/about');
  assert(about.includes("<title>About HIDI India | Women's Ethnic Fashion Brand</title>"));
  assert(about.includes('name="keywords" content="HIDI India, Women&#39;s Ethnic Occasion Wear, Elegant ethnic wear brand, Indian ethnic fashion brand, Modern ethnic fashion for women"'));
  const work=normalizeSeoIdentity(head+body,'/collections/work-wear');
  assert(work.includes("<title>Shop Women's Workwear Ethnic Wear Online | HIDI</title>"));
  assert(work.includes('name="keywords" content="Women&#39;s Work Wear Kurtas, Office Wear Kurtas for Women, Work Wear Kurta Sets for Women, Office Wear Kurta Sets, Buy Office Wear Kurtas Online"'));
  const casual=normalizeSeoIdentity(head+body,'/collections/casual-wear');
  assert(casual.includes("<title>Women's Casual Wear Kurta Sets Online | HIDI India</title>"));
  assert(casual.includes('name="keywords" content="Women&#39;s Casual Wear, Casual Wear for Women Online, Women&#39;s Casual Kurta Sets, Casual Ethnic Wear for Women, Daily Wear Kurta Sets for Women"'));
  const occasional=normalizeSeoIdentity(head+body,'/collections/occasional-wear');
  assert(occasional.includes("<title>Women's Ethnic Occasion Wear &amp; Anarkali Sets | HIDI</title>"));
  assert(occasional.includes('name="keywords" content="Women&#39;s Occasion Wear, Occasion Wear for Women Online, Women&#39;s Ethnic Occasion Wear, Occasion Wear Kurta Sets, Party Wear Kurta Sets for Women"'));
  const ananya=normalizeSeoIdentity(head+body,'/collections/ananyas-pick');
  assert(ananya.includes("<title>Buy Designer kurta sets for women Online | HIDI INDIA</title>"));
  assert(ananya.includes('name="keywords" content="Designer kurta sets for women, Embroidered kurta sets, Anarkali kurta sets online, Stylish Indian wear for women, Three piece kurta sets for women"'));
  const twin=normalizeSeoIdentity(head+body,'/collections/twin-tales');
  assert(twin.includes("<title>Stylish Women's Co-ord Sets &amp; Kurta Sets | HIDI India</title>"));
  assert(twin.includes('name="keywords" content="Women&#39;s co-ord sets, Stylish co-ord sets for women, Ethnic co-ord sets for women"'));
});
test('public aliases redirect indexable navigation while mutations, APIs, private shopping paths, canonical host and previews pass through',()=>{
  const call=(host,url='/collections/all?size=M',method='GET')=>{
    const result={status:null,headers:null,ended:false};
    const response={writeHead(status,headers){result.status=status;result.headers=headers;},end(){result.ended=true;}};
    result.handled=handleCanonicalHostRedirect({method,url,headers:{'x-forwarded-host':host}},response);
    return result;
  };
  assert.deepEqual(call('www.hidiindia.com'),{status:308,headers:{location:'https://hidiindia.com/collections/all?size=M','cache-control':'public, max-age=3600'},ended:true,handled:true});
  assert.deepEqual(call('thehidi.com','/checkout?step=payment','POST'),{status:null,headers:null,ended:false,handled:false});
  for(const path of ['/api/cart','/v1/products','/admin/products','/account/orders','/cart','/checkout?step=payment','/order-confirmed?order=example','/wishlist','/search?q=kurta','/review/example']) {
    assert.deepEqual(call('www.hidiindia.com',path,'GET'),{status:null,headers:null,ended:false,handled:false},path+' stays on its current origin');
    assert.deepEqual(call('thehidi.com',path,'HEAD'),{status:null,headers:null,ended:false,handled:false},path+' HEAD stays on its current origin');
  }
  assert.equal(call('www.thehidi.com','/products/example').status,308);
  for(const host of ['hidiindia.com','thidigk.thehidi.com','localhost:3000','www.hidiindia.com.evil.example'])assert.deepEqual(call(host),{status:null,headers:null,ended:false,handled:false});
});
test('image eligibility is limited to exact published catalogue assets on the canonical host',()=>{
  const known=publishedImages[0];
  assert(isPublishedProductImage(known));
  assert(shouldIndexPublishedImage(200,'image/webp','hidiindia.com',known));
  assert(!shouldIndexPublishedImage(200,'image/jpeg; charset=binary','www.hidiindia.com',known));
  assert(shouldIndexPublishedImage(200,'image/svg+xml','hidiindia.com','/brand/hidi-logo-header.svg'));
  assert(!shouldIndexPublishedImage(200,'image/svg+xml','hidiindia.com','/brand/unknown.svg'));
  assert(!shouldIndexPublishedImage(200,'image/svg+xml','thidigk.thehidi.com','/brand/hidi-logo-header.svg'));
  for(const input of [[404,'image/webp','hidiindia.com'],[304,'application/json','hidiindia.com'],[200,'application/json','hidiindia.com'],[200,'image/webp','thidigk.thehidi.com'],[200,'image/webp','thehidi.com']])assert(!shouldIndexPublishedImage(...input,known));
  for(const path of ['/admin','/api/orders','/media/private/customer.jpg','/media/products/variants/unknown/private.jpg',known+'/other',known+'?private=1']){
    assert(!isPublishedProductImage(path));assert(!shouldIndexPublishedImage(200,'image/webp','hidiindia.com',path));
  }
});
test('verified cached image responses remain eligible without opening unknown files or previews',()=>{
 const known=publishedImages[0];
 assert(shouldIndexPublishedImage(304,'image/webp','hidiindia.com',known));
 assert(shouldIndexPublishedImage(304,'','hidiindia.com',known));
 assert(!shouldIndexPublishedImage(200,'','hidiindia.com',known));
 assert(!shouldIndexPublishedImage(304,'','preview.invalid',known));
 assert(!shouldIndexPublishedImage(304,'','hidiindia.com','/media/products/private.jpg'));
});
test('catalogue refresh admits future published photos while rejecting draft, private, signed and foreign references',()=>{
 const path='/media/products/variants/reviewed-future/photo-20261017.webp';
 const bad=['/media/private/customer.jpg','https://foreign.example/media/products/private.jpg','https://user:pass@hidiindia.com'+path,path+'?sig=private',path+'#private'];
 const product={slug:'future-published-style',status:'ACTIVE',images:[{url:'https://thidigk.thehidi.com'+path},...bad.map(url=>({url}))]};
 const before=JSON.stringify(product);assert(!isPublishedProductImage(path));
 assert.equal(registerPublishedProductImages([{...product,slug:'draft-style',status:'DRAFT'}]),0);
 assert.equal(registerPublishedProductImages([product]),1);assert(isPublishedProductImage(path));
 assert.equal(registerPublishedProductImages([product]),0);assert.equal(JSON.stringify(product),before);
 for(const unknown of ['/media/private/customer.jpg','/media/products/private.jpg'])assert(!isPublishedProductImage(unknown));
});
test('the existing sitemap refresh registers future catalogue images without extra backend reads',async()=>{
 const path='/media/products/variants/future-sitemap/photo-20261017.jpg';let calls=0,body,status;
 const products=[{slug:'future-sitemap-style',images:[{url:path}]},{slug:'draft-photo',status:'DRAFT',images:[{url:'/media/products/variants/future-sitemap/private.jpg'}]}];
 const handler=createSeoSitemap({catalogueUrl:'http://fixture/products',isProductionRequest:()=>true,fetcher:async()=>{calls++;return {ok:true,text:async()=>JSON.stringify(products)};}});
 const response={writeHead:s=>status=s,end:value=>body=value};
 await handler({method:'GET'},response);assert.equal(status,200);assert(body.includes('https://hidiindia.com'+path));assert(isPublishedProductImage(path));
 assert(!body.includes('private.jpg'));await handler({method:'GET'},response);assert.equal(calls,1);
});
test('private, error, preview, product and unsupported destination metadata stays unchanged',()=>{
  const page='<head><title>Existing product | HIDI</title><meta name="description" content="Existing facts"></head><body>Exact</body>';
  for(const path of [undefined,'/cart','/checkout','/account','/products/existing-product','/lookbook','/collections/unknown'])assert.equal(normalizeSeoIdentity(page,path),page);
  const error=page.replace('Existing product | HIDI','404: Not found');
  assert.equal(normalizeSeoIdentity(error,'/collections/all'),error);
});
test('cached product metadata is restored only from the matching published product graph; facts remain exact',()=>{
  const product={'@type':'Product',url:'https://thidigk.thehidi.com/products/existing-product',name:'Current dress',description:'Existing approved description',offers:{price:'1199.00',availability:'https://schema.org/InStock'}};
  const source=JSON.stringify(product);
  assert.deepEqual(productRouteMetadata([[product]],'/products/existing-product'),{title:'Current dress | HIDI',socialTitle:'Current dress',description:'Existing approved description'});
  assert.equal(JSON.stringify(product),source,'The product record and offers remain unchanged');
  assert.equal(productRouteMetadata([product],'/products/another-product'),null,'Previous route data cannot become the new metadata');
  assert.equal(productRouteMetadata([product],'/cart'),null);
  assert.equal(productRouteMetadata([{'@type':'Product',url:'https://other.example/products/existing-product',name:'Other',description:'Other'}],'/products/existing-product'),null);
});
test('streamed body JSON-LD normalizes across UTF-8/tag boundaries while visible markup stays exact',async()=>{
  const visible='<body><p>₹1,490 — 🪷 తెలుగు</p><img src="https://thidigk.thehidi.com/media/real.jpg">';
  const json='<script type="application/ld+json">'+JSON.stringify({'@type':'Product',url:'https://thidigk.thehidi.com/products/real-style',offers:{price:'1490',url:'https://thehidi.com/products/real-style'}})+'</script>';
  const input=Buffer.from(visible+json+'<button>Add to cart</button></body>');
  const chunks=Array.from(input,x=>Buffer.from([x]));const stream=Readable.from(chunks).pipe(seoIdentityTransform());let output='';for await(const chunk of stream)output+=chunk.toString();
  assert(output.startsWith(visible));assert(output.endsWith('<button>Add to cart</button></body>'));
  assert(output.includes('https://hidiindia.com/products/real-style'));assert(output.includes('"price":"1490"'));
});
test('malformed schema and adjacent Unicode text are preserved; client script is valid JavaScript',async()=>{
  const input='<script type="application/ld+json">broken</script>'+'🪷'.repeat(1500);let output='';for await(const chunk of Readable.from([input]).pipe(seoIdentityTransform()))output+=chunk.toString();assert.equal(output,input);
  new Function(clientMetadataScript.replace(/^<script[^>]*>|<\/script>$/g,''));
});
test('sitemap covers all public catalogue products and excludes private/draft inventory',()=>{
  const xml=sitemapXml([{slug:'published-style'},{slug:'published-style'},{slug:'draft-style',status:'DRAFT'},{slug:'sold-out-style',inStock:false}]);
  assert.equal(xml.match(/published-style/g).length,1);
  assert(xml.includes('/collections/twin-tales'));
  assert(xml.includes('/products/sold-out-style'));
  assert(!xml.includes('draft-style'));
  assert(!xml.includes('/checkout')&&!xml.includes('/admin'));
  assert.equal((xml.match(/https:\/\/hidiindia\.com\/privacy<\/loc>/g)||[]).length,1,'Existing published privacy policy has one sitemap entry');
  assert(!xml.includes('/lookbook'),'Unready editorial page remains out of public discovery');
  assert.throws(()=>sitemapXml([{slug:'../admin'}]));
});
test('image sitemap keeps product associations and excludes draft, private, signed and foreign images',()=>{
  const [first, second] = publishedImages;
  const item = {slug:'published-style', images:[{url:'https://thidigk.thehidi.com'+first}],
    variants:[{images:[{url:canonicalOriginForTest+first},{url:second},
      {url:'https://foreign.example'+first},{url:'https://hidiindia.com.evil.example'+first},
      {url:'https://user:pass@hidiindia.com'+first},{url:first+'?sig=private'},
      {url:'/media/private/customer.jpg'},{url:'javascript:alert(1)'},{url:'https://hidiindia.com'+first+'#private'}]}]};
  assert.deepEqual(productImageUrls(item),[canonicalOriginForTest+first,canonicalOriginForTest+second]);
  const before=JSON.stringify(item);
  const xml=sitemapXml([item,{...item,status:'DRAFT',slug:'draft-style'},{slug:'no-photos',images:[]}]);
  assert(xml.includes('xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"'));
  assert.equal((xml.match(/<image:image>/g)||[]).length,2);
  assert(xml.includes('<loc>https://hidiindia.com/products/no-photos</loc></url>'));
  assert(!xml.includes('draft-style')&&!xml.includes('sig=')&&!xml.includes('foreign.example'));
  assert(!xml.includes('image:caption')&&!xml.includes('image:title')&&!xml.includes('image:license'));
  assert.equal(JSON.stringify(item),before,'Published catalogue records remain untouched');
  const removed=sitemapXml([{slug:'published-style',images:[]}]);
  assert(!removed.includes('<image:image>'),'Removed image association does not remain cached in generated XML');
});
const canonicalOriginForTest='https://hidiindia.com';
function response(){return {status:null,headers:null,body:null,writeHead(status,headers){this.status=status;this.headers=headers;},end(body){this.body=body;}};}
test('preview gets no sitemap and performs no backend request',async()=>{
  let reads=0;const handler=createSeoSitemap({catalogueUrl:'https://api.example/v1/products',isProductionRequest:()=>false,fetcher:()=>{reads++;throw new Error('must not read');}});
  const res=response();await handler({method:'GET'},res);assert.equal(res.status,404);assert.equal(reads,0);assert(res.headers['X-Robots-Tag'].includes('noindex'));
});
test('sitemap reads are GET-only, omit customer credentials and are cached; HEAD returns no body',async()=>{
  let reads=0;const handler=createSeoSitemap({catalogueUrl:'https://api.example/v1/products',isProductionRequest:()=>true,fetcher:async(url,options)=>{
    reads++;assert.equal(options.method,'GET');assert(!options.headers.Cookie&&!options.headers.Authorization);return {ok:true,text:async()=>JSON.stringify([{slug:'live-style'}])};
  }});
  const first=response();await handler({method:'GET',headers:{cookie:'private'}},first);assert.equal(first.status,200);assert(first.body.includes('live-style'));
  const head=response();await handler({method:'HEAD'},head);assert.equal(head.status,200);assert.equal(head.body,undefined);assert.equal(reads,1);
});
test('catalogue failure returns an uncached 503 rather than a misleading partial sitemap',async()=>{
  const handler=createSeoSitemap({catalogueUrl:'https://api.example/v1/products',isProductionRequest:()=>true,fetcher:async()=>({ok:false})});const res=response();await handler({method:'GET'},res);assert.equal(res.status,503);assert.equal(res.headers['Cache-Control'],'no-store');
});


test('streamed public head metadata is corrected across byte boundaries before JavaScript, with visible body preserved',async()=>{
 const body='<body><h1>Contact HIDI</h1><p>Phone: +91 70937 09353</p></body>';
 const input='<html><head><title>Contact &amp; Help | HIDI</title><meta property="og:site_name" content="HIDI"><meta name="description" content="Old"></head>'+body+'</html>';
 for(const size of [1,7,50,1000]) for(const source of [input,input.replace('<meta property="og:site_name" content="HIDI">','')]) {
  const bytes=Buffer.from(source),chunks=[];for(let i=0;i<bytes.length;i+=size)chunks.push(bytes.subarray(i,i+size));
  let result='';for await(const chunk of Readable.from(chunks).pipe(seoIdentityTransform('/contact')))result+=chunk.toString();
  assert(result.includes('<title>Contact HIDI India | Official Store Support</title>'));
  assert(result.includes('property="og:site_name" content="HIDI India"'));
  assert(result.endsWith(body+'</html>'));
 }
 for(const path of [undefined,'/checkout']){let result='';for await(const chunk of Readable.from([input]).pipe(seoIdentityTransform(path)))result+=chunk.toString();assert.equal(result,input);}
});
