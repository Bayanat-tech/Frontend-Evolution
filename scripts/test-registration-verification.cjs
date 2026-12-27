const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const vm=require('node:vm');const ts=require('typescript');
function compile(file,dependencies={}) {const module={exports:{}};const js=ts.transpileModule(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;vm.runInNewContext(js,{module,exports:module.exports,require:name=>Object.hasOwn(dependencies,name)?dependencies[name]:name.endsWith('.css')?{}:require(name),window:global.window,document:global.document,console,Date,Buffer,Set,Map},{filename:file});return module.exports;}
const helper=compile('src/pages/security/registrationVerification.ts');
const token='a'.repeat(64),other='b'.repeat(64);const storage=()=>{const data=new Map();return {getItem:key=>data.get(key)||null,setItem:(key,value)=>data.set(key,value),removeItem:key=>data.delete(key)};};
test('verification link survives removal from URL and a page reload in the same tab',()=>{const store=storage();assert.equal(helper.registrationVerificationToken('#'+token,store,100),token);assert.equal(helper.registrationVerificationToken('',store,101),token);});
test('opening a new verification link replaces the previous application token',()=>{const store=storage();helper.registrationVerificationToken('#'+token,store,100);assert.equal(helper.registrationVerificationToken('#'+other,store,101),other);});
test('invalid new link cannot silently submit a previous application',()=>{const store=storage();helper.registrationVerificationToken('#'+token,store,100);assert.equal(helper.registrationVerificationToken('#invalid',store,101),'');assert.equal(helper.registrationVerificationToken('',store,102),'');});
test('expired tokens are discarded',()=>{const store=storage();helper.registrationVerificationToken('#'+token,store,0);assert.equal(helper.registrationVerificationToken('',store,24*60*60*1000),'');});
test('successful submission clears the saved token',()=>{const store=storage();helper.registrationVerificationToken('#'+token,store,100);helper.clearRegistrationVerification(store);assert.equal(helper.registrationVerificationToken('',store,101),'');});
test('blocked browser storage does not break the original verification link',()=>{const store={getItem(){throw new Error('blocked');},setItem(){throw new Error('blocked');},removeItem(){throw new Error('blocked');}};assert.equal(helper.registrationVerificationToken('#'+token,store),token);assert.equal(helper.registrationVerificationToken('',store),'');});
test('password form submits the original token after a real component remount',async()=>{
  const {JSDOM}=require('jsdom');const dom=new JSDOM('<div id="root"></div>',{url:'https://example.invalid/register/verify#'+token});global.window=dom.window;global.document=dom.window.document;Object.defineProperty(global,'navigator',{value:dom.window.navigator,configurable:true});global.IS_REACT_ACT_ENVIRONMENT=true;
  const React=require('react');const {createRoot}=require('react-dom/client');const {MemoryRouter}=require('react-router-dom');const requests=[];
  const {RegistrationPage}=compile('src/pages/RegistrationPage.tsx',{
    './security/registrationVerification':helper,
    './security/registrationValidation':{registrationIdentityError:()=>null,registrationByteLength:value=>value.length},
    './security/RegistrationCountryPicker':{RegistrationCountryPicker:()=>null},
    './security/PlatformPasswordInput':{PlatformPasswordInput:props=>React.createElement('input',{type:'password',...props})},
    '../api/client':{api:{post:async(url,body)=>{requests.push({url,body});return {data:{data:{approvalPending:true,loginid:'qa',publicCompanyCode:'QA'}}};}}},
  });
  const container=document.getElementById('root');let root=createRoot(container);
  const render=()=>React.createElement(MemoryRouter,{initialEntries:['/register/verify'],future:{v7_startTransition:true,v7_relativeSplatPath:true}},React.createElement(RegistrationPage,{verify:true}));
  try{
    await React.act(async()=>root.render(render()));assert.equal(window.location.hash,'');await React.act(async()=>root.unmount());
    root=createRoot(container);await React.act(async()=>root.render(render()));const inputs=container.querySelectorAll('input[type=password]');assert.equal(inputs.length,2,'Password form must remain usable after refreshing');
    const setter=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;
    await React.act(async()=>{for(const input of inputs){setter.call(input,'Qa-test-123');input.dispatchEvent(new window.Event('input',{bubbles:true}));}});
    await React.act(async()=>container.querySelector('form').dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true})));
    assert.equal(requests.length,1);assert.equal(requests[0].body.token,token);assert.equal(helper.registrationVerificationToken('',window.sessionStorage),'');
  }finally{await React.act(async()=>root.unmount());dom.window.close();delete global.window;delete global.document;delete global.IS_REACT_ACT_ENVIRONMENT;}
});
