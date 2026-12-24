import{i as e,n as t,r as n,t as r}from"./markdown.L7cSHhn9.js";import{n as i,r as a,t as o}from"./youtube.Dq9_nmZC.js";import{a as s,c,d as l,f as u,i as d,l as f,n as ee,o as te,r as ne,s as re,t as ie,u as p}from"./editor.Bf9ejsUR.js";function m(e,t=``,n=``){return e.lang===`en`||e.lang===`ko`?e.lang:n.match(/^_(?:posts|books|projects|pages)\/(en|ko)\//)?.[1]||(/[가-힣]/.test(`${e.title??``} ${t}`)?`ko`:`en`)}function h(e,t){return String(e.translation_key??t.split(`/`).at(-1)?.replace(/\.md$/,``)??``)}var ae=`더 이상 고정글을 게시할 수 없다.`;function g(e=`blog`){if(e!==`blog`&&e!==`books`&&e!==`projects`&&e!==`about`)throw new y(400,`콘텐츠 종류가 올바르지 않습니다.`);return e}function oe(e){if(e===`_pages/about.md`||e===`_pages/ko/about.md`)return`about`;if(ce(e))return`blog`;if(/^_books\/(?:[\p{L}\p{N}_-]+\/)*[\p{L}\p{N}_-]+\.md$/u.test(e))return`books`;if(/^_projects\/(?:[\p{L}\p{N}_-]+\/)*[\p{L}\p{N}_-]+\.md$/u.test(e))return`projects`;throw new y(400,`콘텐츠 경로가 올바르지 않습니다.`)}function _(e){return g(e.collection??(e.sourcePath?oe(e.sourcePath):`blog`))}function v(e){let t=e.profile;return t&&typeof t==`object`&&!Array.isArray(t)?t:{}}function se(e){return[e.cover,e.thumbnail,e.img,v(e).image].filter(e=>typeof e==`string`)}var y=class extends Error{status;constructor(e,t){super(t),this.status=e}};function b(e){return Array.isArray(e)?e.filter(e=>typeof e==`string`):typeof e==`string`?e.split(/[,\s]+/).filter(Boolean):[]}function ce(e){return/^_posts\/(?:(?:en|ko)\/)?(?:[a-zA-Z0-9_-]+\/){1,2}[a-zA-Z0-9_.-]+\.md$/.test(e)&&!e.includes(`..`)}function le(e){let t=_(e);if(t===`blog`)return;let n=e.metadata;if(t===`about`){if(n.layout!==`about`||n.permalink!==(x(e)===`ko`?`/ko/`:`/`))throw new y(422,`소개 페이지의 주소와 레이아웃은 변경할 수 없습니다.`);if(n.profile!==void 0&&(!n.profile||typeof n.profile!=`object`||Array.isArray(n.profile)))throw new y(422,`프로필 정보 형식을 확인해 주세요.`);let t=v(n);for(let e of[`name`,`location`,`bio`,`image`,`more_info`])if(t[e]!==void 0&&(typeof t[e]!=`string`||t[e].length>(e===`more_info`?1e4:2e3)))throw new y(422,`프로필 정보를 확인해 주세요.`);if(n.subtitle!==void 0&&(typeof n.subtitle!=`string`||n.subtitle.length>2e3))throw new y(422,`소개 부제목을 확인해 주세요.`)}if(t===`projects`&&n.review!==void 0&&(typeof n.review!=`string`||n.review.length>1e4))throw new y(422,`프로젝트 후기는 10,000자까지 입력할 수 있습니다.`);for(let e of[`author`,`status`,`role`,`category`,`cover`,`img`,`olid`,`buy_link`])if(n[e]!==void 0&&(typeof n[e]!=`string`||n[e].length>2e3))throw new y(422,`${e} 정보를 확인해 주세요.`);for(let e of[`isbn`,`released`,`goodreads_review`,`period`])if(n[e]!==void 0&&![`string`,`number`].includes(typeof n[e]))throw new y(422,`${e} 정보를 확인해 주세요.`);for(let e of[`stars`,`importance`]){let t=n[e];if(t!==void 0&&(typeof t!=`number`||!Number.isFinite(t)||t<0||(e===`stars`?t>5:!Number.isInteger(t))))throw new y(422,e===`stars`?`별점은 0부터 5까지 입력해 주세요.`:`정렬 순서는 0 이상의 정수로 입력해 주세요.`)}for(let e of[`started`,`finished`,...t===`books`?[`date`]:[]]){if(n[e]===void 0)continue;let t=n[e],r=new Date(`${t}T00:00:00Z`);if(typeof t!=`string`||!/^\d{4}-\d{2}-\d{2}$/.test(t)||Number.isNaN(r.getTime())||r.toISOString().slice(0,10)!==t)throw new y(422,`날짜를 확인해 주세요.`)}for(let e of[`stack`,`highlights`,`lessons`,`categories`]){let t=n[e];if(!(t===void 0||e===`categories`&&typeof t==`string`)&&(!Array.isArray(t)||t.length>50||t.some(e=>typeof e!=`string`||e.length>2e3)))throw new y(422,`${e} 목록을 확인해 주세요.`)}function r(e){if(typeof e!=`string`||e.length>2e3)return!1;try{return[`https:`,`http:`].includes(new URL(e).protocol)}catch{return!1}}if(t===`projects`&&n.redirect!==void 0&&!r(n.redirect))throw new y(422,`프로젝트 링크는 http 또는 https 주소로 입력해 주세요.`);if(n.buy_link!==void 0&&!r(n.buy_link))throw new y(422,`구매 링크는 http 또는 https 주소로 입력해 주세요.`);for(let e of se(n))if(!(e===void 0||r(e))&&(typeof e!=`string`||!e||e.includes(`:`)||e.startsWith(`//`)||e.includes(`\\`)||e.split(`/`).includes(`..`)))throw new y(422,`표지 이미지 주소를 확인해 주세요.`);if(n.links!==void 0&&(!Array.isArray(n.links)||n.links.length>20||n.links.some(e=>!e||typeof e!=`object`||typeof e.label!=`string`||!e.label.trim()||e.label.length>200||!r(e.url))))throw new y(422,`프로젝트 링크의 이름과 http 또는 https 주소를 입력해 주세요.`)}function x(e){return m({...e.metadata,title:e.title},e.body,e.sourcePath??``)}function S(e){return!e.sourcePath&&!e.slug&&!e.metadata.translation_key?``:h(e.metadata,e.sourcePath??(_(e)===`blog`?`${e.date}-${e.slug}.md`:`${e.slug}.md`))}function ue(e){if(!e.sourcePath||_(e)===`about`)throw new y(400,`발행된 글을 열어 번역본을 추가해 주세요.`);if(e.body.includes(`/api/media/`)||JSON.stringify(e.metadata).includes(`/api/media/`))throw new y(422,`첨부 사진을 포함한 원본 변경을 먼저 발행한 뒤 번역본을 추가해 주세요.`);let t={...e.metadata,lang:x(e)===`en`?`ko`:`en`,translation_key:S(e)};for(let e of[`canonical`,`canonical_url`,`external_source`,`draft`,`last_updated`,`pinned`])delete t[e];return _(e)!==`projects`&&delete t.redirect,_(e)===`books`&&delete t.date,{...e,metadata:t,title:``,description:``,body:e.body,sourcePath:null,sourceSha:null,slug:/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(e.slug)?e.slug:``}}function de(e){let t=e.split(`/`).slice(1,-1);return(t[0]===`en`||t[0]===`ko`)&&t.shift(),t.join(`/`)}function fe(e){let t=S(e);if(e={...e,metadata:{...e.metadata,lang:x(e),...t?{translation_key:t}:{}}},_(e)!==`projects`||!(`links`in e.metadata))return e;le(e);let n=e=>e.replace(/[\r\n]+/g,` `).replace(/[\\`*_[\]<>]/g,`\\$&`),r=[e.body.trimEnd()],i=e.metadata.links;i?.length&&r.push(i.map(e=>`- [${n(e.label)}](<${new URL(e.url).href}>)`).join(`
`));let a={...e.metadata};delete a.links;let o=r.filter(Boolean).join(`

`);if(o.length>3e5)throw new y(413,`글이 너무 깁니다.`);return{...e,body:o,metadata:a}}function pe(e){let t=_(e),n=x(e);return e.sourcePath?e.sourcePath.replace(/^_posts\/(?:en|ko)\//,`_posts/${n}/`):t===`blog`?`_posts/${n}/${e.category}/${e.date}-${e.slug}.md`:`_${t}/${n}/${e.slug}.md`}function me(t,n=new Map,r=!1){t=fe(t);let i=_(t),a={...t.metadata,title:t.title.trim(),lang:x(t),translation_key:S(t)};if((i===`blog`||t.description.trim()||`description`in a)&&(a.description=t.description.trim()),(i===`blog`||t.tags.length||`tags`in a)&&(a.tags=t.tags),i===`blog`){a.date=t.date;let e=t.sourcePath?de(t.sourcePath):void 0,n=t.metadata.category_override===!0?b(t.metadata.categories)[0]:e,r=!!(t.sourcePath&&t.category!==n);r&&(a.legacy_categories=[...new Set([...b(t.metadata.legacy_categories),...b(t.metadata.categories),n])],a.category_override=!0),a.categories=r||!t.sourcePath?[t.category]:t.metadata.categories??[t.category]}let o=new Date().toISOString().slice(0,10);i===`books`&&!r&&!a.date&&(a.date=o),a.last_updated=o,delete a.draft,r&&(a.draft=!0);let s=t.body;for(let[e,t]of n)s=s.replaceAll(e,t);if(!r&&s.includes(`/api/media/`))throw new y(422,`다른 초안의 이미지가 포함되어 있습니다. 이미지를 다시 첨부해 주세요.`);for(let e of[`cover`,`thumbnail`,`img`])if(typeof a[e]==`string`&&(a[e]=n.get(a[e])??a[e]),!r&&typeof a[e]==`string`&&a[e].includes(`/api/media/`))throw new y(422,`표지 이미지를 다시 첨부해 주세요.`);if(a.profile&&typeof a.profile==`object`&&!Array.isArray(a.profile)){let e={...v(a)};if(typeof e.image==`string`){let t=n.get(e.image)??e.image;if(!r&&t.includes(`/api/media/`))throw new y(422,`프로필 사진을 다시 첨부해 주세요.`);e.image=t}a.profile=e}return`---\n${e(a,{lineWidth:140,sortMapEntries:!0}).trimEnd()}\n---\n\n${s.trim()}\n`}var he={about:[{key:`profile.name`,label:`프로필 이름`},{key:`profile.location`,label:`활동 지역`},{key:`profile.bio`,label:`짧은 소개`},{key:`profile.image`,label:`프로필 사진`,placeholder:`https://…`},{key:`profile.image_circular`,label:`소개 페이지 사진 원형 표시`,type:`checkbox`}],projects:[{key:`stack`,label:`사용 스택`,type:`stack`,placeholder:`Astro, TypeScript, Cloudflare Workers`},{key:`lessons`,label:`배운 점`,type:`lines`},{key:`review`,label:`후기`,type:`paragraph`},{key:`highlights`,label:`성과`,type:`lines`}],books:[{key:`date`,label:`발행일`,type:`date`,note:`미입력 시 발행한 날짜`},{key:`cover`,label:`표지 이미지`,placeholder:`https://…`}]};function ge(e){let t=document.getElementById(`collection-fields`),n=[],r=`blog`;function i(e,t){let n=e.key.startsWith(`profile.`)?v(t)[e.key.slice(8)]:t[e.key];return Array.isArray(n)?n.join(e.type===`stack`?`, `:`
`):e.type===`checkbox`?String(n===!0):String(n??``)}function a(a,o){if(r=a,n=[],t.replaceChildren(),a!==`blog`)for(let r of he[a]){let a=document.createElement(`label`);a.textContent=r.label;let s=r.type===`lines`||r.type===`paragraph`?document.createElement(`textarea`):document.createElement(`input`);if(s.id=`metadata-${r.key.replaceAll(`.`,`-`)}`,s.setAttribute(`aria-label`,r.label),s.placeholder=r.placeholder??``,s instanceof HTMLTextAreaElement?(s.rows=3,r.type===`paragraph`&&(s.maxLength=1e4)):s.type=r.type===`checkbox`||r.type===`date`?r.type:`text`,s.value=i(r,o),s instanceof HTMLInputElement&&r.type===`checkbox`&&(s.checked=s.value===`true`),n.push({field:r,input:s,original:s.value}),s.addEventListener(`input`,e),a.append(s),r.note){let e=document.createElement(`small`);e.textContent=r.note,a.append(e)}t.append(a)}}function o(e){let t={...e};r===`about`&&(t.profile={...v(e)});for(let{field:e,input:r,original:i}of n){let n=r instanceof HTMLInputElement&&e.type===`checkbox`,a=n?String(r.checked):r.value.trim();if(a===i)continue;let o=e.key.startsWith(`profile.`),s=o?v(t):t,c=o?e.key.slice(8):e.key;a?s[c]=e.type===`stack`||e.type===`lines`?a.split(e.type===`stack`?`,`:`
`).map(e=>e.trim()).filter(Boolean):n?r.checked:a:delete s[c]}return t}return{load:a,read:o,acceptSaved:e=>{for(let t of n)t.original=i(t.field,e)},setLocked:e=>{t.disabled=e},setImage:(e,t)=>{let r=n.find(t=>t.field.key===e)?.input;r&&(r.value=t)}}}function _e(e){let t=e.tokens?.length===1&&a(e.text.trim());return t?`<p data-youtube="true">${t.url}</p>\n`:!1}var ve=new n({renderer:{paragraph:_e,text:_e}});function ye(e,t){let n=document.createElement(`iframe`);for(let[r,a]of Object.entries(i(e,t)))n.setAttribute(r,a);return n}var be=new r({headingStyle:`atx`,codeBlockStyle:`fenced`,bulletListMarker:`-`,emDelimiter:`*`});be.addRule(`youtube`,{filter:e=>e.nodeName===`P`&&e.hasAttribute(`data-youtube`)&&!!a(e.textContent??``),replacement:(e,t)=>{let n=o(t.getAttribute(`data-width`)),r=a(t.textContent??``).url;return n?`\n\n<p data-youtube="true" data-width="${n}">${r}</p>\n\n`:`\n\n${r}\n\n`}}),be.keep([`u`,`mark`,`span`,`table`]),be.addRule(`imageLayout`,{filter:e=>e.nodeName===`FIGURE`&&e.getAttribute(`data-image-caption`)===`true`||e.getAttribute(`data-image-pair`)===`true`||e.nodeName===`IMG`&&[`data-image-align`,`data-image-width`,`width`,`height`].some(t=>e.hasAttribute(t)),replacement:(e,t)=>`\n\n${t.outerHTML}\n\n`}),be.addRule(`strike`,{filter:[`s`,`del`],replacement:e=>`~~${e}~~`}),be.addRule(`styledBlock`,{filter:e=>/^(P|H[1-6])$/.test(e.nodeName)&&e.hasAttribute(`style`),replacement:(e,t)=>`\n\n${t.outerHTML}\n\n`});function xe(e){if(!e||/[\u0000-\u001f\u007f]/.test(e))return!1;try{let t=new URL(e,`https://yonayonay.github.io`);return[`http:`,`https:`,`mailto:`].includes(t.protocol)&&!t.username&&!t.password}catch{return!1}}function Se(e){if(e.startsWith(`/api/media/`)||e.startsWith(`/assets/`))return!0;try{let t=new URL(e);return t.protocol===`https:`&&!t.username&&!t.password}catch{return!1}}function Ce(e){return t.sanitize(e,{FORBID_TAGS:[`script`,`style`,`form`,`input`,`button`,`iframe`,`object`,`embed`],FORBID_ATTR:[`srcset`]})}function we(e){let t=document.createElement(`template`);return t.innerHTML=Ce(ve.parse(e,{async:!1})),t}function Te(e){let t=we(e);for(let e of t.content.querySelectorAll(`li > p[data-youtube]:first-child`))e.before(document.createElement(`p`));return t.innerHTML}function Ee(e){let t=we(e);for(let e of t.content.querySelectorAll(`p[data-youtube]`)){let t=a(e.textContent??``);t&&e.replaceWith(ye(t,e.getAttribute(`data-width`)))}return t.content}function De(e){let t=document.createElement(`template`);t.innerHTML=Ce(e);for(let e of t.content.querySelectorAll(`figure[data-image-caption="true"]`)){let t=e.querySelector(`figcaption`),n=e.querySelector(`img`);n&&!t?.textContent?.trim()&&e.replaceWith(n)}for(let e of Array.from(t.content.children)){if(e.tagName!==`IMG`)continue;let t=e.ownerDocument.createElement(`p`);e.replaceWith(t),t.append(e)}return be.turndown(t.content)}function Oe(e){let t=e.replace(/^(`{3,}|~{3,})[^\n]*\n[\s\S]*?^\1\s*$/gm,``).replace(/`[^`\n]*`/g,``);if(/\{%|\{\{|\[\^|<!--|\$\$/.test(t))return!0;let n=new Set(`p.h1.h2.h3.h4.h5.h6.strong.b.em.i.u.s.del.mark.span.ul.ol.li.blockquote.pre.code.hr.br.a.img.figure.figcaption.div.table.thead.tbody.tr.th.td.colgroup.col`.split(`.`));return/<figure\b(?!\s+data-image-caption=["']true["']\s*>)|<div\b(?!\s+data-image-pair=["']true["']\s*>)/i.test(t)||/<(?:p|h[1-6]|span|img|table|td|th|a)\b[^>]*\b(?:class|id)\s*=/i.test(t)?!0:[...t.matchAll(/<\/?([a-z][a-z0-9-]*)(?:\s[^>]*|\/)?\s*>/gi)].some(e=>!n.has(e[1].toLowerCase()))}function ke(e,t){return t===`ko`&&e.name_ko||e.name}var Ae={blogDescription:`Learning notes and practical research on software development, life in Canada, careers, and finance.`,blogDescriptionKo:`소프트웨어 개발, 캐나다 생활, 커리어와 금융에 관한 학습 기록과 실용적인 리서치`,blogName:`Yona's Blog`,defaultOgImage:`/assets/img/yona.jpg`,email:`i_am_yona22@tuta.com`,githubUrl:`https://github.com/yonayonay`,latestPostsLimit:5,privacy:{body:`## Reading and searching

You can read this blog and subscribe by RSS without an account or email address. When you open the homepage, the site uses your browser’s preferred language to show Korean or English. It does not request your location. Your browser remembers your theme and any language you choose for future visits to the homepage.

Search runs in your browser. New search links put the search text after \`#q=\`. This part stays out of the request to the host, but it can appear in your browser history and in links you share. Opening an older \`?q=\` link sends that query to the host once before the browser converts it.

## Hosting and analytics

[GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) hosts this site and logs visitor IP addresses for security.

I use [Umami Cloud](https://umami.is/privacy) for public page statistics without analytics cookies. Umami processes the page title and path, referrer, language, screen size and browser information. It uses IP addresses to estimate location and distinguish visits. The tracker excludes URL query strings and fragments. If your browser signals Do Not Track (DNT) or Global Privacy Control (GPC), the blog skips loading Umami.

## External content

Articles with videos use [YouTube’s privacy-enhanced mode](https://support.google.com/youtube/answer/171780?hl=en) (youtube-nocookie.com). When the player loads to show the thumbnail, Google may receive your IP address, browser information and the video ID even before you press play. Playing the video can send additional data to Google, and the player may store data in your browser. Opening the direct link takes you to YouTube. See [Google’s Privacy Policy](https://policies.google.com/privacy?hl=en).

Some book reviews load images from WordPress.com. The Useful Info page requests Vancouver weather from Open-Meteo and exchange rates from Frankfurter. It uses fixed Vancouver coordinates, not your device location. If comments are enabled, they use GitHub and Giscus. These services can receive your IP address and browser information when content loads. Their privacy policies apply.

## Writing and contact

The private editor uses GitHub sign-in and Cloudflare to store drafts and login sessions. Drafts become public when published. If you email me, I use your address and message to respond.`,bodyKo:`## 글 읽기와 검색

회원가입이나 이메일 주소 없이 글을 읽고 RSS로 구독할 수 있습니다. 첫 화면은 브라우저의 기본 언어가 한국어이면 한국어로, 그 외에는 영어로 열립니다. 위치 정보는 요청하지 않습니다. 직접 선택한 언어와 화면 테마는 브라우저에 저장되고, 다음에 첫 화면을 열 때 선택한 언어가 우선합니다.

글 검색은 브라우저에서 처리합니다. 새 검색 링크에서는 검색어가 \`#q=\` 뒤에 붙어 서버로 전송되지 않습니다. 다만 브라우저 방문 기록이나 공유한 링크에는 검색어가 남을 수 있습니다. 예전 \`?q=\` 링크를 열면 처음 한 번은 서버에 검색어가 전달된 뒤 브라우저가 새 주소 형식으로 바꿉니다.

## 호스팅과 방문 통계

이 블로그를 호스팅하는 [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)는 보안을 위해 방문자의 IP 주소를 기록합니다.

공개 페이지의 방문 통계에는 분석용 쿠키를 사용하지 않는 [Umami Cloud](https://umami.is/privacy)를 이용합니다. Umami는 페이지 제목과 경로, 유입 경로, 언어, 화면 크기, 브라우저 정보를 처리하고 IP 주소로 대략적인 위치를 추정하고 방문을 구분합니다. 통계에서 주소의 쿼리 문자열과 해시 부분은 제외합니다. 브라우저가 추적 거부(DNT) 또는 글로벌 개인정보 보호 제어(GPC) 신호를 보내면 Umami를 불러오지 않습니다.

## 외부 콘텐츠

글에 삽입한 영상은 [YouTube 개인정보 보호 강화 모드](https://support.google.com/youtube/answer/171780?hl=ko)(youtube-nocookie.com)를 사용합니다. 썸네일을 표시하기 위해 플레이어를 불러올 때, 재생 버튼을 누르기 전에도 IP 주소, 브라우저 정보, 영상 ID가 Google에 전달될 수 있습니다. 영상을 재생하면 추가 정보가 Google에 전달될 수 있으며, 플레이어는 브라우저에 데이터를 저장할 수 있습니다. ‘YouTube에서 열기’를 누르면 YouTube로 이동합니다. 자세한 내용은 [Google 개인정보처리방침](https://policies.google.com/privacy?hl=ko)을 참고하세요.

일부 서평은 WordPress.com에서 이미지를 불러옵니다. 생활 정보 페이지에서는 Open-Meteo에 밴쿠버 날씨를, Frankfurter에 환율을 요청합니다. 날씨에는 기기의 위치 대신 미리 정한 밴쿠버 좌표를 사용합니다. 댓글 기능을 켠 경우 GitHub와 Giscus를 이용합니다. 외부 콘텐츠를 불러올 때 해당 서비스에 IP 주소와 브라우저 정보가 전달될 수 있으며 각 서비스의 개인정보처리방침이 적용됩니다.

## 글 작성과 문의

관리자 작성 공간은 GitHub 로그인과 Cloudflare를 사용해 초안과 로그인 세션을 저장합니다. 초안은 발행할 때 공개됩니다. 이메일로 문의하시면 답변을 위해 주소와 메시지를 사용합니다.`,updated:`2026-12-20`},resourcesDescription:`Weekly reads from tech blogs, favorite links, and Vancouver weather and exchange rates.`,resourcesDescriptionKo:`기술 블로그의 주간 새 글과 즐겨찾기, 밴쿠버 날씨와 환율을 모았습니다.`,seoDescription:`Development learning notes, life in Canada, finance research, and book reviews by Yona.`,seoDescriptionKo:`Yona의 개발 학습 기록, 캐나다 생활 이야기, 금융 리서치와 독서 노트를 모은 개인 블로그입니다.`,siteTitle:`Yona's thoughts`,usefulInfo:{baseCurrency:`USD`,enabled:!0,latitude:49.2827,location:`Vancouver, BC`,longitude:-123.1207,targetCurrencies:[`KRW`,`CAD`]},xUrl:``},je={study:`study-log`,dev:`study-log`,english:`study-log`,money:`money-talk`,finance:`money-talk`,stock:`money-talk`,property:`money-talk`,thoughts:`life-thoughts`,uncategory:`life-thoughts`,life:`life-thoughts`,"opinions-is-my-own":`life-thoughts`,retrospect:`life-thoughts`,tips:`useful-tips`,general:`useful-tips`,"in-canada":`useful-tips`,canada:`useful-tips`};function C(e,t,n){if(typeof e!=`string`||!e.trim()||e.length>t)throw new y(422,`${n}을 확인해 주세요.`);return e.trim()}function Me(e){if(!e||typeof e!=`object`||Array.isArray(e))throw new y(422,`설정 형식이 올바르지 않습니다.`);return e}function Ne(e,t){if(!Array.isArray(e)||e.length>t)throw new y(422,`항목 수 또는 설정 형식을 확인해 주세요.`);return e}function Pe(e){let t=Me(e),n=C(t.slug,60,`카테고리 주소`);if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(n))throw new y(422,`카테고리 주소에는 영문 소문자, 숫자, 하이픈을 사용하세요.`);return{name:C(t.name,100,`영어 카테고리 이름`),...t.name_ko===void 0||t.name_ko===``?{}:{name_ko:C(t.name_ko,100,`한국어 카테고리 이름`)},slug:n}}function Fe(e,t){if(new Set(e).size!==e.length)throw new y(422,t)}function Ie(e,t,n){if(typeof e!=`string`||e.length>t)throw new y(422,`${n}을 확인해 주세요.`);return e.trim()}function Le(e,t,n,r){if(typeof e!=`number`||!Number.isFinite(e)||e<t||e>n)throw new y(422,`${r}을 확인해 주세요.`);return e}function Re(e,t,n=!1){let r=Ie(e,2e3,t);if(n&&/^\/api\/media\//.test(r))throw new y(422,`공유 이미지에는 먼저 발행한 공개 이미지 주소를 사용하세요.`);if(!r||n&&/^\/(?!\/)/.test(r))return r;try{let e=new URL(r);if(n&&e.pathname.startsWith(`/api/media/`))throw new y(422,`공유 이미지에는 먼저 발행한 공개 이미지 주소를 사용하세요.`);if([`http:`,`https:`].includes(e.protocol)&&!e.username&&!e.password)return r}catch(e){if(e instanceof y)throw e}throw new y(422,`${t}에는 올바른 http 또는 https 주소를 입력하세요.`)}function ze(e){let t={...Ae,...e},n=Ie(t.email,254,`이메일`);if(n&&!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(n))throw new y(422,`이메일 주소를 확인해 주세요.`);let r=Le(t.latestPostsLimit,1,20,`최근 글 수`);if(!Number.isInteger(r))throw new y(422,`최근 글 수는 1~20 사이의 정수로 입력하세요.`);let i=Me(t.usefulInfo);if(typeof i.enabled!=`boolean`)throw new y(422,`날씨·환율 표시 설정을 확인해 주세요.`);let a=C(i.baseCurrency,3,`기준 통화`).toUpperCase(),o=Ne(i.targetCurrencies,8).map(e=>C(e,3,`비교 통화`).toUpperCase());if(!/^[A-Z]{3}$/.test(a)||!o.length||o.some(e=>!/^[A-Z]{3}$/.test(e)||e===a))throw new y(422,`통화는 USD, CAD, KRW 같은 3자리 코드로 입력하고 기준 통화는 비교 통화에서 제외하세요.`);Fe(o,`비교 통화가 중복됩니다.`);let s=Me(t.privacy),c=C(s.updated,10,`개인정보 안내 수정일`),l=new Date(c);if(!/^\d{4}-\d{2}-\d{2}$/.test(c)||Number.isNaN(l.getTime())||l.toISOString().slice(0,10)!==c)throw new y(422,`개인정보 안내 수정일을 확인해 주세요.`);return{blogDescription:C(t.blogDescription,500,`영어 소개 문구`),blogDescriptionKo:C(t.blogDescriptionKo,500,`한국어 소개 문구`),seoDescription:C(t.seoDescription,500,`영어 검색 설명`),seoDescriptionKo:C(t.seoDescriptionKo,500,`한국어 검색 설명`),siteTitle:C(t.siteTitle,100,`사이트 이름`),blogName:C(t.blogName,100,`블로그 제목`),email:n,githubUrl:Re(t.githubUrl,`GitHub 링크`),xUrl:Re(t.xUrl,`X 링크`),defaultOgImage:Re(t.defaultOgImage,`공유 기본 이미지`,!0),latestPostsLimit:r,resourcesDescription:C(t.resourcesDescription,500,`유용한 자료 영어 소개`),resourcesDescriptionKo:C(t.resourcesDescriptionKo,500,`유용한 자료 한국어 소개`),usefulInfo:{enabled:i.enabled,location:C(i.location,100,`날씨 지역 이름`),latitude:Le(i.latitude,-90,90,`위도`),longitude:Le(i.longitude,-180,180,`경도`),baseCurrency:a,targetCurrencies:o},privacy:{body:C(s.body,3e4,`개인정보 안내 영어 본문`),bodyKo:C(s.bodyKo,3e4,`개인정보 안내 한국어 본문`),updated:c}}}function Be(e){let t=Me(e),n=Ne(t.categories,40).map(e=>{let t=Me(e),n=Pe(t);if(Object.hasOwn(je,n.slug))throw new y(422,`이 카테고리 주소는 기존 글에서 사용 중인 별칭입니다. 다른 주소를 입력하세요.`);let r=Ne(t.children,40).map(Pe);return Fe(r.map(e=>e.slug),`같은 상위 카테고리에 중복된 주소가 있습니다.`),{children:r,...n}});Fe(n.map(e=>e.slug),`상위 카테고리 주소가 중복됩니다.`);let r=0,i=Ne(t.favorites,50).map(e=>{let t=Me(e);return{items:Ne(t.items,200).map(e=>{let t=Me(e),n=C(t.href,2e3,`링크 주소`);if(!/^\/(?!\/)/.test(n)){let e;try{e=new URL(n)}catch{throw new y(422,`올바른 링크 주소를 입력하세요.`)}if(![`http:`,`https:`].includes(e.protocol)||e.username||e.password)throw new y(422,`링크에는 http 또는 https 주소를 사용하세요.`)}let i=t.note===void 0||t.note===``?void 0:C(t.note,500,`링크 설명`);return r++,{href:n,...i?{note:i}:{},title:C(t.title,200,`링크 이름`)}}),name:C(t.name,100,`즐겨찾기 그룹 이름`)}});if(r>500)throw new y(422,`즐겨찾기는 500개까지 저장할 수 있습니다.`);return Fe(i.map(e=>e.name.toLowerCase()),`즐겨찾기 그룹 이름이 중복됩니다.`),{...ze(t),categories:n,favorites:i}}function Ve(e,t=`en`){return e.categories.flatMap(e=>[{value:e.slug,label:ke(e,t)},...e.children.map(n=>({value:`${e.slug}/${n.slug}`,label:`${ke(e,t)} / ${ke(n,t)}`}))])}function He(e,t=`en`){return e.categories.flatMap(e=>e.children.map(n=>({value:`${e.slug}/${n.slug}`,label:ke(n,t)})))}var Ue=[`posts`,`books`,`projects`,`about`,`site`,`description`,`resources`,`privacy`,`categories`,`favorites`],We={site:[{path:`siteTitle`,label:`사이트 이름 · 로고 텍스트, 하단 영역`,max:100},{path:`blogName`,label:`블로그 제목`,max:100},{path:`email`,label:`이메일`,max:254,note:`비워 두면 사이트 하단과 개인정보 안내의 이메일 링크를 숨깁니다.`},{path:`githubUrl`,label:`GitHub 링크`,max:2e3},{path:`xUrl`,label:`X 링크`,max:2e3},{path:`defaultOgImage`,label:`공유 기본 이미지 주소`,max:2e3,note:`이미지 주소 또는 /assets/ 경로. 비워 두면 사이트 기본 공유 이미지를 사용합니다.`},{path:`latestPostsLimit`,label:`홈 화면 최근 글 수`,type:`number`,min:1,limit:20}],resources:[{path:`resourcesDescription`,label:`유용한 자료 영어 소개`,type:`textarea`,max:500},{path:`resourcesDescriptionKo`,label:`유용한 자료 한국어 소개`,type:`textarea`,max:500},{path:`usefulInfo.enabled`,label:`날씨·환율 표시`,type:`checkbox`},{path:`usefulInfo.location`,label:`날씨 지역 이름`,max:100},{path:`usefulInfo.latitude`,label:`위도`,type:`number`,min:-90,limit:90},{path:`usefulInfo.longitude`,label:`경도`,type:`number`,min:-180,limit:180},{path:`usefulInfo.baseCurrency`,label:`기준 통화`,max:3,note:`USD, CAD, KRW 같은 3자리 통화 코드`},{path:`usefulInfo.targetCurrencies`,label:`비교 통화`,type:`list`,max:100,note:`쉼표로 구분하세요. 예: KRW, CAD`}],privacy:[{path:`privacy.body`,label:`개인정보 안내 영어 본문`,type:`textarea`,max:3e4},{path:`privacy.bodyKo`,label:`개인정보 안내 한국어 본문`,type:`textarea`,max:3e4}]};function Ge(e,t,n,r){let i=e=>document.getElementById(e),a=null,o=``,s={},c=!1,l=!1,u=new Set,d=e=>{i(`settings-status`).textContent=e};function f(){c=!0,d(`변경사항이 있습니다. 저장하면 블로그에 반영됩니다.`),i(`settings-save`).disabled=l}function ee(e=!0){if(!a)return;let t=i(`category`),n=i(`category-parent`),r=t.value,o=i(`content-language`).value===`ko`?`ko`:`en`,s=e&&!r&&(!n.value||i(`editor`).hidden),c=r.split(`/`)[0]||n.value||a.categories[0]?.slug||``;if(n.replaceChildren(...a.categories.map(e=>new Option(ke(e,o),e.slug))),c&&!a.categories.some(e=>e.slug===c)){let e=new Option(`${c} · 기존 분류`,c);e.disabled=!0,n.add(e)}n.value=c;let l=He(a,o).filter(e=>e.value.startsWith(`${c}/`));if(t.replaceChildren(new Option(`하위 분류를 선택하세요`,``),...l.map(e=>new Option(e.label,e.value))),r&&!l.some(e=>e.value===r)){let e=new Option(`${r} · 하위 분류 선택 필요`,r);e.disabled=!0,t.add(e)}t.value=r||(s?l[0]?.value??``:``),te()}function te(){i(`new-post`).disabled=i(`workspace`).dataset.collection===`blog`&&(!a||!He(a).some(e=>e.value===i(`category`).value))}i(`category-parent`).addEventListener(`change`,()=>{let e=i(`category`);e.value=``,ee(!1),e.dispatchEvent(new e.ownerDocument.defaultView.Event(`input`,{bubbles:!0}))}),i(`category`).addEventListener(`change`,te);function ne(e){a=Be(e.settings),o=e.sha,s=e.usage,u=new Set(Ve(a).map(e=>e.value)),c=!1,v(),ee(),d(`저장된 설정을 불러왔습니다.`)}async function re(){if(!l){l=!0,i(`settings-fields`).disabled=!0,i(`settings-save`).disabled=!0;try{ne(await e(`/api/site-settings`))}catch(e){d(e instanceof Error?e.message:`설정을 불러오지 못했습니다. 다시 불러오기를 눌러 주세요.`)}finally{l=!1,i(`settings-fields`).disabled=!a,i(`settings-save`).disabled=!c}}}function ie(e,t,n,r={}){let i=document.createElement(`label`);i.textContent=r.optional||r.readonly?e:`${e} *`;let a=document.createElement(`input`);return a.value=t,a.maxLength=r.max??100,a.readOnly=r.readonly??!1,a.required=!r.optional&&!a.readOnly,a.placeholder=r.placeholder??``,a.addEventListener(`input`,()=>{n(a.value),f()}),i.append(a),i}function p(e,t,n=!1){let r=document.createElement(`button`);return r.type=`button`,r.textContent=e,r.disabled=n,r.addEventListener(`click`,()=>{t(),f(),v()}),r}function m(e,t,n,r=!0){let i=document.createElement(`div`);i.className=`row-actions`;let a=n=>{let[r]=e.splice(t,1);e.splice(t+n,0,r)},o=p(`↑`,()=>a(-1),t===0);o.setAttribute(`aria-label`,`${n} 위로`);let s=p(`↓`,()=>a(1),t===e.length-1);s.setAttribute(`aria-label`,`${n} 아래로`);let c=p(`삭제`,()=>e.splice(t,1),!r);return c.setAttribute(`aria-label`,`${n} 삭제`),i.append(o,s,c),i}function h(e,t){let n=document.createElement(`section`);n.className=`manager-group`;let r=document.createElement(`h3`);r.textContent=`${e||`새 그룹`} · ${t}`;let i=document.createElement(`div`);return i.className=`manager-group-body`,n.append(r,i),{card:n,content:i,summary:r}}function ae(e,t,n){let r=document.createElement(`div`);r.className=`category-row`;let i=ie(`영어 이름`,e.name,t=>{e.name=t}),a=ie(`한국어 이름`,e.name_ko??``,t=>{e.name_ko=t},{optional:!0,placeholder:`비워 두면 영어 이름을 표시합니다.`}),o=ie(`주소`,e.slug,t=>{e.slug=t},{readonly:u.has(t),max:60,placeholder:`영문 소문자·숫자·하이픈`}),c=o.querySelector(`input`);i.querySelector(`input`).addEventListener(`blur`,()=>{e.slug||(e.slug=e.name.toLowerCase().replace(/[^a-z0-9\s-]/g,``).trim().replace(/\s+/g,`-`),c.value=e.slug)});let l=document.createElement(`small`);return l.textContent=u.has(t)?`${n?`${n}/`:``}${e.slug} · 글/초안 ${s[t]??0}개`:`저장 후 주소는 고정됩니다.`,r.append(i,a,o,l),r}function g(){let e=i(`category-groups`);e.replaceChildren(),a&&a.categories.forEach((t,n)=>{let{card:r,content:i,summary:o}=h(ke(t,`ko`),`하위 ${t.children.length}개`),c=ae(t,t.slug);c.addEventListener(`input`,()=>{o.textContent=`${ke(t,`ko`)||`새 그룹`} · 하위 ${t.children.length}개`}),c.append(m(a.categories,n,`${t.name||`상위 카테고리`} 카테고리`,!s[t.slug])),i.append(c),t.children.forEach((e,n)=>{let r=`${t.slug}/${e.slug}`,a=ae(e,r,t.slug);a.classList.add(`child-row`),a.append(m(t.children,n,`${e.name||`하위 카테고리`} 카테고리`,!s[r])),i.append(a)}),i.append(p(`＋ 하위 카테고리 추가`,()=>{t.children.push({name:``,slug:``})})),e.append(r)})}function oe(){let e=i(`favorite-groups`);e.replaceChildren(),a&&a.favorites.forEach((t,n)=>{let{card:r,content:i,summary:o}=h(t.name,`링크 ${t.items.length}개`),s=document.createElement(`div`);s.className=`manager-group-heading`;let c=ie(`그룹 이름`,t.name,e=>{t.name=e,o.textContent=`${e||`새 그룹`} · 링크 ${t.items.length}개`});s.append(c,m(a.favorites,n,`${t.name||`즐겨찾기`} 그룹`)),i.append(s),t.items.forEach((e,n)=>{let r=document.createElement(`div`);r.className=`favorite-row`,r.append(ie(`링크 이름`,e.title,t=>e.title=t,{max:200}),ie(`링크 주소`,e.href,t=>e.href=t,{max:2e3,placeholder:`https://example.com`}),ie(`설명 (선택)`,e.note??``,t=>e.note=t,{max:500,optional:!0}),m(t.items,n,`${e.title||`링크`}`)),i.append(r)}),i.append(p(`＋ 링크 추가`,()=>{t.items.push({href:``,title:``})})),e.append(r)})}function _(){if(a){for(let[e,t]of Object.entries(We)){let n=i(`${e}-fields`);n.replaceChildren();for(let r of t){let t=r.path.split(`.`),i=t.pop(),o=t.reduce((e,t)=>e[t],a),s=document.createElement(`label`),c=r.type!==`checkbox`&&![`email`,`githubUrl`,`xUrl`,`defaultOgImage`].includes(r.path);s.textContent=c?`${r.label} *`:r.label;let l=r.type===`textarea`?document.createElement(`textarea`):document.createElement(`input`);if(l.required=c,l.id=`setting-${r.path.replaceAll(`.`,`-`)}`,l.tagName===`TEXTAREA`){let t=l;t.rows=e===`privacy`?16:3,t.maxLength=r.max??500}else{let e=l;e.type=r.type===`checkbox`?`checkbox`:r.type===`number`?`number`:`text`,e.maxLength=r.max??500,r.type===`checkbox`&&(e.checked=o[i]===!0),r.type===`number`&&(e.min=String(r.min),e.max=String(r.limit),e.step=r.path===`latestPostsLimit`?`1`:`any`)}if(l.value=Array.isArray(o[i])?o[i].join(`, `):String(o[i]),l.addEventListener(`input`,()=>{o[i]=r.type===`checkbox`?l.checked:r.type===`number`?l.value.trim()?Number(l.value):NaN:r.type===`list`?l.value.split(/[,\s]+/).filter(Boolean):l.value,f()}),s.append(l),r.note){let e=document.createElement(`small`);e.textContent=r.note,s.append(e)}n.append(s)}}i(`privacy-updated`).textContent=a.privacy.updated,i(`admin-site-title`).textContent=a.siteTitle,document.title=`Admin · ${a.siteTitle}`}}function v(){a&&(i(`blog-description-en`).value=a.blogDescription,i(`blog-description-ko`).value=a.blogDescriptionKo,i(`seo-description-en`).value=a.seoDescription,i(`seo-description-ko`).value=a.seoDescriptionKo),_(),g(),oe()}async function se(e){if(!await t())return;let r=e===`posts`||e===`books`||e===`projects`||e===`about`;if(!r||await n(e===`posts`?`blog`:e)){i(`nav-more`).setAttribute(`aria-expanded`,`false`),i(`workspace`).hidden=!r,i(`settings-panel`).hidden=r,i(`category-manager`).hidden=e!==`categories`,i(`favorites-manager`).hidden=e!==`favorites`,i(`blog-description-manager`).hidden=e!==`description`;for(let t of[`site`,`resources`,`privacy`])i(`${t}-manager`).hidden=e!==t;for(let t of Ue)i(`manage-${t}`).setAttribute(`aria-pressed`,String(t===e));r||(i(`manager-heading`).textContent=i(`manage-${e}`).textContent),i(`manager-description`).textContent=e===`site`?`사이트 이름과 연락처, 공유 이미지, 홈 화면을 설정하세요. 저장하면 사이트 전체에 함께 적용됩니다.`:e===`resources`?`자료 페이지의 소개 문구와 날씨 지역, 환율 표시를 관리하세요. 즐겨찾기 링크는 즐겨찾기 메뉴에서 수정합니다.`:e===`privacy`?`개인정보 안내 본문을 영어·한국어별로 수정하세요. Markdown으로 제목과 링크를 작성할 수 있습니다. 이메일은 사이트 설정을 사용하고, 본문을 변경하면 수정일이 갱신됩니다.`:e===`description`?`랜딩 페이지와 블로그 상단의 소개 문구를 영어·한국어별로 설정하세요. 소개·프로필의 자기소개 글과는 별개입니다. 저장하고 반영하면 사이트에 적용됩니다.`:e===`categories`?`영어·한국어 이름과 순서를 따로 설정하세요. 이름을 바꿔도 주소는 유지됩니다. 글이 있는 카테고리는 삭제할 수 없으며, 새 카테고리는 글을 발행하면 블로그에 표시됩니다.`:`유용한 자료 페이지에 표시할 그룹과 링크를 관리하세요. 위·아래 버튼으로 순서를 바꿀 수 있으며, 빈 그룹은 표시되지 않습니다.`}}for(let e of Ue)i(`manage-${e}`).addEventListener(`click`,()=>void se(e));for(let[e,t]of[[`blog-description-en`,`blogDescription`],[`blog-description-ko`,`blogDescriptionKo`],[`seo-description-en`,`seoDescription`],[`seo-description-ko`,`seoDescriptionKo`]])i(e).addEventListener(`input`,()=>{a&&(a[t]=i(e).value,f())});return i(`add-category`).addEventListener(`click`,()=>{a&&(a.categories.push({children:[],name:``,slug:``}),f(),v())}),i(`add-favorite-group`).addEventListener(`click`,()=>{a&&(a.favorites.push({items:[],name:``}),f(),v())}),i(`settings-reload`).addEventListener(`click`,()=>{l||(!c||window.confirm(`저장하지 않은 설정을 버리고 다시 불러올까요?`))&&re()}),i(`settings-download`).addEventListener(`click`,()=>{if(!a)return;let e=URL.createObjectURL(new Blob([JSON.stringify(a,null,2)],{type:`application/json`})),t=document.createElement(`a`);t.href=e,t.download=`site-settings.json`,t.click(),URL.revokeObjectURL(e)}),i(`settings-save`).addEventListener(`click`,()=>void(async()=>{if(!l&&a&&c)try{let t=Be(a);l=!0,i(`settings-fields`).disabled=!0,i(`settings-save`).disabled=!0,d(`설정을 저장하는 중입니다…`);let n=await e(`/api/site-settings`,{method:`PUT`,body:JSON.stringify({settings:t,sha:o})});ne(n),r?.(n),d(`설정을 저장했습니다. 블로그에 반영되기까지 잠시 걸릴 수 있습니다. `);let s=document.createElement(`a`);s.href=n.workflowUrl,s.textContent=`반영 상태 확인`,s.target=`_blank`,s.rel=`noreferrer`,i(`settings-status`).append(s)}catch(e){d(e instanceof Error?e.message:`저장하지 못했습니다. 내용을 내려받은 뒤 다시 불러와 주세요.`)}finally{l=!1,i(`settings-fields`).disabled=!a,i(`settings-save`).disabled=!c}})()),{load:re,refreshCategories:ee,siteTitle:()=>a?.siteTitle??``,isDirty:()=>c||l,canLogout:()=>!l&&(!c||window.confirm(`저장하지 않은 설정이 있습니다. 로그아웃할까요?`))}}var Ke=f.create({name:`youtube`,group:`block`,atom:!0,addAttributes:()=>({url:{default:null},width:{default:null,parseHTML:e=>o(e.getAttribute(`data-width`))}}),parseHTML:()=>[{tag:`p[data-youtube]`,priority:60,getAttrs:e=>{let t=a(e.textContent??``);return t?{url:t.url}:!1}}],renderHTML:({node:e})=>[`p`,{"data-youtube":`true`,"data-width":e.attrs.width},e.attrs.url],addNodeView:()=>({node:e,editor:t,getPos:n})=>{let r=document.createElement(`div`),i=a(e.attrs.url);i&&r.append(ye(i,e.attrs.width));let o=document.createElement(`button`);return o.type=`button`,o.className=`video-resize`,o.textContent=`영상 크기 조정`,o.contentEditable=`false`,o.addEventListener(`click`,()=>{let e=n();t.isEditable&&e!==void 0&&(t.commands.setNodeSelection(e),document.getElementById(`media-pixels`)?.focus())}),r.append(o),{dom:r,stopEvent:e=>e.target===o}}}),qe=f.create({name:`imageFigure`,group:`block`,content:`image imageCaption`,selectable:!1,parseHTML:()=>[{tag:`figure[data-image-caption="true"]`}],renderHTML:()=>[`figure`,{"data-image-caption":`true`},0]}),Je=f.create({name:`imageCaption`,content:`inline*`,parseHTML:()=>[{tag:`figcaption`}],renderHTML:()=>[`figcaption`,0]}),Ye=f.create({name:`imagePair`,group:`block`,content:`(image | imageFigure){0,2}`,isolating:!0,parseHTML:()=>[{tag:`[data-image-pair="true"]`,priority:60}],renderHTML:({node:e})=>[e.children.some(e=>e.type.name===`imageFigure`)?`div`:`p`,{"data-image-pair":`true`},0],addProseMirrorPlugins(){return[new l({appendTransaction:(e,t,n)=>{if(!e.some(e=>e.docChanged))return null;let r=n.tr;return n.doc.descendants((e,t)=>{if(e.type.name===this.name&&e.childCount<2)return r.replaceWith(r.mapping.map(t),r.mapping.map(t+e.nodeSize),e.content),!1}),r.docChanged?r:null}})]}});function Xe(e){let t=e=>document.getElementById(e),n=t(`body`),r=t(`rich-toolbar`),i=null,l=``,f=!1,m=!1,h=!1,ae=!1,g=!0,oe=t=>{let n=`clipboardData`in t?t.clipboardData:t.dataTransfer,r=Array.from(n?.files??[]);return r.length?(t.preventDefault(),e.upload(r).catch(e.report),!0):!1},_=ee.extend({addAttributes(){return{...this.parent?.(),"data-image-align":{default:null,parseHTML:e=>{let t=e.getAttribute(`data-image-align`);return[`left`,`center`,`right`].includes(t??``)?t:null}},"data-image-width":{default:null,parseHTML:e=>{let t=e.getAttribute(`data-image-width`);return[`25`,`50`,`75`,`100`].includes(t??``)?t:null}}}},addNodeView(){return({node:t,editor:n,getPos:r})=>{let i=document.createElement(`img`);i.addEventListener(`click`,e=>{if(!n.isEditable||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;let t=r();t!==void 0&&(n.commands.setNodeSelection(t),n.view.focus())}),i.alt=t.attrs.alt??``,i.title=t.attrs.title??``;for(let e of[`data-image-align`,`data-image-width`,`width`,`height`])t.attrs[e]!=null&&i.setAttribute(e,String(t.attrs[e]));let a=!1;return e.imageSrc(t.attrs.src).then(e=>{a||(i.src=e)}).catch(()=>{a||(i.alt=`이미지를 불러오지 못했습니다.`)}),{dom:i,destroy:()=>{a=!0}}}}});function v(n){i?.destroy(),i=new c({element:t(`rich-body`),extensions:[re.configure({link:{openOnClick:!1,isAllowedUri:xe,HTMLAttributes:{target:null,rel:`noopener noreferrer`}}}),te,s.configure({multicolor:!0}),d.configure({types:[`heading`,`paragraph`],defaultAlignment:null}),ne.configure({table:{resizable:!1}}),Ke,qe,Je,Ye,_.configure({allowBase64:!1}),ie.configure({placeholder:`본문 내용을 입력하거나 이미지를 붙여넣으세요.`})],content:`${Te(n)}<p></p>`,editable:!h,editorProps:{attributes:{role:`textbox`,"aria-label":`글 본문`,"aria-required":String(t(`body`).required),"aria-multiline":`true`,spellcheck:`true`},transformPastedHTML:Ce,handlePaste:(e,t)=>{if(oe(t))return!0;let{$from:n,empty:r}=e.state.selection;if(!e.editable||!r||n.parent.type.name!==`paragraph`||n.parent.content.size)return!1;let o=a(t.clipboardData?.getData(`text/plain`).trim()??``);return!o||!i?!1:i.commands.insertContent({type:`youtube`,attrs:{url:o.url}})},handleDrop:(e,t)=>oe(t)},onUpdate:()=>{f=!0,e.onChange(),b()},onSelectionUpdate:b,onTransaction:b}),i.view.dom.addEventListener(`compositionstart`,()=>{ae=!0,e.onComposition(!0)}),i.view.dom.addEventListener(`compositionend`,()=>{ae=!1,e.onComposition(!1),e.onChange()}),b()}function se(e){let{$from:t}=e.state.selection;return t.parent.type.name===`imageFigure`?e.state.doc.resolve(t.before()):t}function y(e){let t=se(e),n=t.nodeAfter;if(!n||t.parent.type.name===`imagePair`)return null;let r=t.pos+n.nodeSize;for(let e=t.index()+1;e<t.parent.childCount;e++){let i=t.parent.child(e);if(r+=i.nodeSize,i.type.name===`image`||i.type.name===`imageFigure`)return{from:t.pos,to:r,images:[n,i]};if(i.type.name!==`paragraph`||i.content.size)break}return null}function b(){if(!i)return;for(let e of r.querySelectorAll(`[data-mark]`))e.setAttribute(`aria-pressed`,String(i.isActive(e.dataset.mark)));t(`rich-undo`).disabled=h||!i.can().undo(),t(`rich-redo`).disabled=h||!i.can().redo(),t(`table-action`).disabled=h||!i.isActive(`table`);let e=i.state.selection,n=e instanceof p&&e.node.type.name===`image`;for(let t of r.querySelectorAll(`[data-align]`)){let r=t.dataset.align;t.disabled=h||n&&r===`justify`;let a=n?(e.node.attrs[`data-image-align`]??`left`)===r:i.isActive({textAlign:r});t.setAttribute(`aria-pressed`,String(a))}let a=n&&se(i).parent.type.name===`imagePair`,s=t(`image-caption`);s.hidden=!n,s.textContent=e.$from.parent.type.name===`imageFigure`?`캡션 편집`:`캡션 추가`;let c=e instanceof p&&e.node.type.name===`youtube`;t(`image-layout-tools`).hidden=!(n||c),t(`image-presets`).hidden=!n;let l=t(`media-pixels`);(n||c)&&(l.value=o(e.node.attrs.width)??``),l.disabled=h;let u=t(`image-width`);u.disabled=h||a,u.value=l.value?`pixels`:a?`50`:i.getAttributes(`image`)[`data-image-width`]??``;let d=t(`image-pair`);d.hidden=!n,d.textContent=a?`나란히 배치 해제`:`다음 이미지와 나란히`,d.disabled=h||!a&&!y(i);let f=i.getAttributes(`heading`).level;t(`block-style`).value=f?String(f):`0`;let ee=i.getAttributes(`textStyle`);t(`font-family`).value=ee.fontFamily??``,t(`font-size`).value=ee.fontSize??`16px`,t(`line-height`).value=ee.lineHeight??`1.7`}function ce(e){(e||g)&&e!==m&&(e?n.value=x():(l=n.value,f=!1,v(l)),m=e,t(`rich-body`).hidden=e,t(`source-panel`).hidden=!e,r.hidden=e,t(`write-tab`).setAttribute(`aria-pressed`,String(!e)),t(`source-tab`).setAttribute(`aria-pressed`,String(e)))}function le(e){l=e,f=!1,n.value=e,g=!Oe(e),m=!g,g?v(e):(i?.destroy(),i=null),t(`rich-body`).hidden=m,t(`source-panel`).hidden=!m,r.hidden=m,t(`write-tab`).disabled=!g,t(`rich-note`).textContent=g?``:`이 글에는 사용자 정의 HTML 또는 특수 문법이 있어 원문 모드로 열었습니다. 원문을 그대로 수정할 수 있습니다.`,t(`rich-note`).hidden=g,t(`write-tab`).setAttribute(`aria-pressed`,String(!m)),t(`source-tab`).setAttribute(`aria-pressed`,String(m))}function x(){return m?n.value:f&&i?De(i.getHTML()):l}function S(e){!i||h||m||(e(i),b())}t(`image-width`).addEventListener(`change`,e=>S(t=>{let n=e.target.value||null;t.chain().focus().updateAttributes(`image`,{"data-image-width":n,width:null,height:null}).run()}));let ue=t(`media-pixels`);ue.addEventListener(`input`,()=>{let e=o(ue.value);!ue.validity.valid||ue.value&&!e||S(t=>{let n=t.state.selection;if(!(n instanceof p))return;let r=n.node.type.name;(r===`image`||r===`youtube`)&&t.commands.updateAttributes(r,r===`image`?{width:e,height:null,"data-image-width":null}:{width:e})})}),t(`image-caption`).addEventListener(`mousedown`,e=>e.preventDefault()),t(`image-caption`).addEventListener(`click`,()=>S(e=>{let t=e.state.selection;if(!(t instanceof p)||t.node.type.name!==`image`)return;let n=e.state.tr,r=t.to;if(t.$from.parent.type.name!==`imageFigure`){let i=e.schema.nodes.imageFigure.create(null,[t.node,e.schema.nodes.imageCaption.create()]);n.replaceWith(t.from,t.to,i),r++}e.view.dispatch(n.setSelection(u.create(n.doc,r+1))),e.view.focus()})),t(`image-pair`).addEventListener(`mousedown`,e=>e.preventDefault()),t(`image-pair`).addEventListener(`click`,()=>S(e=>{let t=se(e),n=e.state.tr,r;if(t.parent.type.name===`imagePair`)r=t.before(),n.replaceWith(r,t.after(),t.parent.content);else{let t=y(e);if(!t)return;r=t.from+1,n.replaceWith(t.from,t.to,e.schema.nodes.imagePair.create(null,t.images))}n.doc.nodeAt(r)?.type.name===`imageFigure`&&r++,e.view.dispatch(n.setSelection(p.create(n.doc,r))),e.view.focus()}));let de={bold:e=>{e.chain().focus().toggleBold().run()},italic:e=>{e.chain().focus().toggleItalic().run()},underline:e=>{e.chain().focus().toggleUnderline().run()},strike:e=>{e.chain().focus().toggleStrike().run()},code:e=>{e.chain().focus().toggleCode().run()},codeBlock:e=>{e.chain().focus().toggleCodeBlock().run()},bulletList:e=>{e.chain().focus().toggleBulletList().run()},orderedList:e=>{e.chain().focus().toggleOrderedList().run()},blockquote:e=>{e.chain().focus().toggleBlockquote().run()},rule:e=>{e.chain().focus().setHorizontalRule().run()},highlight:e=>{e.chain().focus().toggleHighlight({color:`#fff3a3`}).run()},clear:e=>{e.chain().focus().unsetAllMarks().clearNodes().unsetTextAlign().run()},undo:e=>{e.chain().focus().undo().run()},redo:e=>{e.chain().focus().redo().run()}};for(let e of r.querySelectorAll(`[data-command]`))e.addEventListener(`mousedown`,e=>e.preventDefault()),e.addEventListener(`click`,()=>S(de[e.dataset.command]));for(let e of r.querySelectorAll(`[data-align]`))e.addEventListener(`mousedown`,e=>e.preventDefault()),e.addEventListener(`click`,()=>S(t=>{let n=e.dataset.align,r=t.state.selection;r instanceof p&&r.node.type.name===`image`?t.chain().focus().updateAttributes(`image`,{"data-image-align":n}).run():t.chain().focus().setTextAlign(n).run()}));t(`block-style`).addEventListener(`change`,e=>S(t=>{let n=Number(e.target.value);n===0?t.chain().focus().setParagraph().run():t.chain().focus().setHeading({level:n}).run()})),t(`font-family`).addEventListener(`change`,e=>S(t=>{let n=e.target.value;n?t.chain().focus().setFontFamily(n).run():t.chain().focus().unsetFontFamily().run()})),t(`font-size`).addEventListener(`change`,e=>S(t=>{t.chain().focus().setFontSize(e.target.value).run()})),t(`line-height`).addEventListener(`change`,e=>S(t=>{t.chain().focus().setLineHeight(e.target.value).run()})),t(`text-color`).addEventListener(`input`,e=>S(t=>{t.chain().focus().setColor(e.target.value).run()})),t(`table-action`).addEventListener(`change`,e=>{let t=e.target,n={row:e=>{e.chain().focus().addRowAfter().run()},column:e=>{e.chain().focus().addColumnAfter().run()},deleteRow:e=>{e.chain().focus().deleteRow().run()},deleteColumn:e=>{e.chain().focus().deleteColumn().run()},header:e=>{e.chain().focus().toggleHeaderRow().run()},merge:e=>{e.chain().focus().mergeCells().run()},split:e=>{e.chain().focus().splitCell().run()},delete:e=>{e.chain().focus().deleteTable().run()}};n[t.value]&&S(n[t.value]),t.value=``});let fe=t(`insert-dialog`),pe=`link`;function me(e){h||m||!i||(pe=e,t(`insert-heading`).textContent={link:`링크 추가`,image:`이미지 주소 추가`,table:`표 추가`,video:`YouTube 영상 추가`}[e],t(`insert-url`).placeholder=e===`video`?`https://youtu.be/…`:`https://example.com`,t(`insert-url-field`).hidden=e===`table`,t(`insert-alt-field`).hidden=e!==`image`,t(`insert-table-fields`).hidden=e!==`table`,t(`insert-url`).value=e===`link`?i.getAttributes(`link`).href??``:``,t(`insert-alt`).value=``,t(`insert-error`).textContent=``,fe.showModal())}t(`rich-video`).addEventListener(`click`,()=>me(`video`)),t(`rich-link`).addEventListener(`click`,()=>me(`link`)),t(`rich-image-url`).addEventListener(`click`,()=>me(`image`)),t(`rich-table`).addEventListener(`click`,()=>me(`table`)),t(`insert-cancel`).addEventListener(`click`,()=>fe.close()),t(`insert-form`).addEventListener(`submit`,e=>{e.preventDefault();let n=t(`insert-url`).value.trim();if(pe===`link`&&!xe(n)||pe===`image`&&!Se(n))t(`insert-error`).textContent=`올바른 주소를 입력하세요. 이미지 주소는 https를 사용하세요.`;else{if(pe===`video`){let e=a(n);if(!e){t(`insert-error`).textContent=`YouTube 영상의 시청 주소나 공유 주소를 입력하세요.`;return}S(t=>t.chain().focus().insertContent({type:`youtube`,attrs:{url:e.url}}).run())}else if(pe===`table`){let e=Number(t(`table-rows`).value),n=Number(t(`table-columns`).value);if(!Number.isInteger(e)||!Number.isInteger(n)||e<1||n<1||e>10||n>10){t(`insert-error`).textContent=`행과 열은 1~10 사이로 입력하세요.`;return}S(t=>{t.chain().focus().insertTable({rows:e,cols:n,withHeaderRow:!0}).run()})}else pe===`image`?he(n,t(`insert-alt`).value):S(e=>{e.state.selection.empty&&!e.isActive(`link`)?e.chain().focus().insertContent({type:`text`,text:n,marks:[{type:`link`,attrs:{href:n}}]}).run():e.chain().focus().extendMarkRange(`link`).setLink({href:n}).run()});fe.close()}}),t(`rich-unlink`).addEventListener(`click`,()=>S(e=>{e.chain().focus().extendMarkRange(`link`).unsetLink().run()}));function he(t,r){m?(n.setRangeText(`\n![${r.replace(/[\[\]\\\n]/g,``)}](${t})\n`,n.selectionStart,n.selectionEnd,`end`),e.onChange()):i?.chain().focus().setImage({src:t,alt:r}).run()}function ge(t){if(m){let r=document.createElement(`p`);r.dataset.imagePair=`true`;for(let{src:e,alt:n}of t){let t=document.createElement(`img`);t.setAttribute(`src`,e),t.alt=n,r.append(t)}n.setRangeText(`\n\n${r.outerHTML}\n\n`,n.selectionStart,n.selectionEnd,`end`),e.onChange()}else i?.chain().focus().insertContent({type:`imagePair`,content:t.map(e=>({type:`image`,attrs:e}))}).run()}return n.addEventListener(`input`,()=>{g=!Oe(n.value),t(`write-tab`).disabled=!g}),t(`source-tab`).addEventListener(`click`,()=>ce(!0)),t(`write-tab`).addEventListener(`click`,()=>ce(!1)),{load:le,getBody:x,insertImage:he,insertImagePair:ge,isComposing:()=>ae,isSource:()=>m,characters:()=>m?n.value.length:i?.state.doc.textContent.length??l.length,setLocked:e=>{h=e,r.disabled=e,i?.setEditable(!e,!1),b()}}}var Ze=5242880;function Qe(e){return e.toLowerCase().replace(/[^a-z0-9\s-]/g,``).trim().replace(/\s+/g,`-`).replace(/-+/g,`-`)}var $e={blog:`글`,books:`책`,projects:`프로젝트`,about:`소개`};function w(e){return document.getElementById(e)}function et(e,t){let n=$e[e],r=e===`projects`||e===`about`?`${n}를`:`${n}을`;w(`workspace`).dataset.collection=e,w(`new-post`).textContent=e===`books`?`＋ 새 기록`:e===`projects`?`＋ 새 프로젝트`:`＋ 새 글`,w(`new-post`).disabled=e===`blog`&&!t.category.value,w(`library-search-label`).textContent=`${n} 찾기`,w(`library-heading`).textContent=e===`books`?`독서 기록`:e===`projects`?`프로젝트 목록`:`글 목록`,w(`empty-heading`).textContent=`${r} 선택하세요`,w(`empty-description`).textContent=`새 ${r} 작성하거나 목록에서 수정할 항목을 선택하세요.`,w(`title-label`).textContent=e===`books`?`책 제목 *`:e===`projects`?`프로젝트 제목 *`:`게시글 제목 *`,w(`title`).required=e!==`about`,w(`about-languages`).hidden=e!==`about`,w(`add-translation`).hidden=e===`about`,w(`new-post`).hidden=e===`about`,w(`blog-category-field`).hidden=e!==`blog`,w(`pinned-field`).hidden=e!==`blog`,w(`blog-date-field`).hidden=e!==`blog`,w(`book-author-field`).hidden=e!==`books`,w(`title-row`).hidden=e===`about`;let i=e===`projects`;w(`project-link-field`).hidden=!i,w(`language-field`).hidden=i,w(`body-toolbar`).hidden=i,w(`extra-settings`).hidden=e===`about`||i,w(`description-label`).textContent=e===`about`?`검색 결과에 표시할 소개`:e===`blog`?`한 줄 요약 *`:i?`한 줄 설명`:`한 줄 요약`,t.description.required=e===`blog`,w(`tags-label`).textContent=e===`blog`?`태그 *`:`태그`,w(`tags`).required=e===`blog`,w(`body-label`).textContent=e===`blog`?`본문 *`:`본문`,w(`body`).required=e===`blog`,w(`cover-attach`).textContent=e===`about`?`프로필 사진 첨부`:`표지 이미지 첨부`,w(`collection-settings`).hidden=e===`blog`,w(`cover-controls`).hidden=i,w(`publish-heading`).textContent=e===`about`?`소개와 프로필을 반영할까요?`:`이 ${r} 발행할까요?`,w(`publish`).textContent=e===`about`?`소개 반영하기`:`발행하기`}var tt=`writer.deployment`,nt={queued:`배포 대기 중`,building:`사이트 검사·빌드 중`,publishing:`GitHub Pages 반영 중`,live:`사이트 반영 완료`,failed:`배포 실패`,superseded:`이후 변경이 배포됨`};function rt(e){let t=null,n,r=w(`deployment`),i=w(`deployment-run`),a=w(`deployment-open`),o=w(`deployment-retry`),s,c=w(`deployment-check`),l=w(`deployment-message`);function u(){clearTimeout(n),t=null,r.hidden=!0,sessionStorage.removeItem(tt)}async function d(){let r=t;if(r){clearTimeout(n),c.disabled=!0,o.hidden=!0;try{let u=await e(`/api/deployment/`+r.commit);if(t!==r)return;if(l.textContent=nt[u.state]+(u.reason?` · `+u.reason:``),u.run&&(i.href=u.run),u.state===`live`||u.state===`superseded`){a.hidden=!1,c.hidden=!0,sessionStorage.removeItem(tt);return}if(u.state===`failed`){i.textContent=`오류 확인`,s=u.runId,o.hidden=!s;return}i.textContent=`배포 기록`,Date.now()-r.started<9e5?n=setTimeout(()=>void d(),15e3):l.textContent+=` · 다시 확인을 눌러 주세요.`}catch{t===r&&(l.textContent=`상태를 가져오지 못했습니다. 배포 기록을 확인하거나 다시 시도하세요.`)}finally{t===r&&(c.disabled=!1)}}}function f(e){if(!/^[a-f0-9]{40}$/.test(e.commit)||!e.workflowUrl.startsWith(`https://github.com/`))return;t=e;try{sessionStorage.setItem(tt,JSON.stringify(e))}catch{}o.hidden=!0,r.hidden=!1,c.hidden=!1,a.hidden=!0,i.textContent=`배포 기록`,i.href=e.workflowUrl;let n=new URL(e.path||`/`,`https://yonayonay.github.io`);a.href=n.origin===`https://yonayonay.github.io`?n.href:`https://yonayonay.github.io/`,a.textContent=e.path?`발행된 페이지 보기`:`사이트 보기`,l.textContent=nt.queued,d()}return w(`deployment-close`).onclick=u,o.onclick=async()=>{let r=t;if(r&&s&&window.confirm(`최근 저장한 버전의 실패한 배포 작업을 다시 실행할까요?`)){o.hidden=!0,c.disabled=!0;try{if(await e(`/api/deployment/`+r.commit,{method:`POST`,body:JSON.stringify({runId:s})}),t!==r)return;r.started=Date.now(),l.textContent=`배포 재시도 중`,n=setTimeout(()=>void d(),1e4)}catch(e){t===r&&(l.textContent=e instanceof Error?e.message:`배포 기록에서 다시 시도해 주세요.`)}finally{t===r&&(c.disabled=!1)}}},c.onclick=()=>void d(),{start(e,t){e.commit&&f({commit:e.commit,workflowUrl:e.workflowUrl,path:t,started:Date.now()})},resume(){let e=sessionStorage.getItem(tt);if(e)try{f(JSON.parse(e))}catch{u()}},close:u}}function it(e){let t=x(e)===`ko`?`/ko`:``,n=_(e);if(n===`about`)return t+`/about/`;let r=encodeURIComponent(n===`blog`&&e.metadata.slug?Qe(String(e.metadata.slug)):e.slug);return n===`blog`?t+`/blog/`+(e.category.includes(`/`)?`category/`+e.category:e.date.slice(0,4))+`/`+r+`/`:t+`/`+n+`/`+r+`/`}function at(e,t){let n=[],r=_(e);e.title.trim()||n.push([`title`,`제목을 입력해 주세요.`]),r===`blog`&&(e.category||n.push([`category`,`하위 분류를 선택해 주세요.`]),e.description.trim()||n.push([`description`,`한 줄 요약을 입력해 주세요.`]),e.body.trim()||n.push([`body`,`본문을 입력해 주세요.`]),e.tags.length||n.push([`tags`,`태그를 한 개 이상 입력해 주세요.`]),e.date||n.push([`date`,`날짜를 선택해 주세요.`])),!e.sourcePath&&!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(e.slug)&&n.push([`slug`,`글 주소에 영문 소문자, 숫자, 하이픈을 사용해 주세요.`]);let i=S(e);i&&!/^[\p{L}\p{N}_-]{1,200}$/u.test(i)&&n.push([`translation-key`,`번역 연결 주소를 확인해 주세요.`]);let a=t?.filter(t=>t.path!==e.sourcePath&&t.language===x(e))??[];return e.slug&&a.some(t=>t.path===pe(e)||t.publicPath===it(e))?n.push([`slug`,`같은 언어에 이미 사용 중인 주소입니다.`]):i&&a.some(e=>e.translationKey===i)&&n.push([`translation-key`,`같은 언어에 이미 연결된 번역이 있습니다.`]),n}var ot=[`draft`,`post`,`unpublished`,`trash`,`orphan`];function st(e,t){return!e||!t?``:t.sourceSha&&t.sourceSha!==e.sha?`원본 변경됨`:t.contentHash&&t.contentHash!==e.contentHash?`미발행 변경 있음`:``}function ct(e,t,n,r){let i=new Map(t.filter(e=>e.sourcePath).map(e=>[e.sourcePath,e])),a=new Map(n?.map(e=>[e.path,e]));if(e===`post`)return(n??[]).filter(e=>e.published).map(e=>({title:e.title,path:e.path,language:e.language,draft:i.get(e.path),detail:e.path.split(`/`).slice(1,-1).filter(e=>e!==`en`&&e!==`ko`).join(` / `),change:st(e,i.get(e.path))}));let o=[];for(let r of t){let t=r.sourcePath?a.get(r.sourcePath):void 0,i=!!(n&&r.sourcePath&&!t);if(e!==`trash`&&(r.sourcePath?i?`orphan`:t?.published??r.published?`post`:`unpublished`:`draft`)!==e)continue;let s=new Date(e===`trash`&&r.trashedAt||r.updated).toLocaleDateString(`ko-KR`),c=r.sourcePath?r.published&&e===`trash`?`발행 글의 수정본`:i?`원본 확인 필요`:`발행 취소`:`초안`;o.push({title:r.title,path:r.sourcePath,language:r.language,draft:r,detail:e===`trash`?`${c} · 삭제일 ${s}`:[r.sourcePath&&c,s].filter(Boolean).join(` · `)})}if(e===`unpublished`)for(let e of n??[])e.published||i.has(e.path)||r.has(e.path)||o.push({title:e.title,path:e.path,language:e.language,detail:`발행 취소`});return o}function lt(e){let t=document.getElementById(`media-manager`),n=document.getElementById(`media-list`),r=document.getElementById(`media-count`),i=document.getElementById(`media-delete-dialog`),a=document.getElementById(`media-refresh`),o=0,s=null;async function c(){let a=e.current();if(!a||a.version===0||a.document.collection===`projects`)return;let c=++o;r.textContent=`첨부 이미지를 불러오는 중…`,n.replaceChildren();let l=await e.api(`/api/drafts/${a.id}/media`);if(c===o&&e.current()?.id===a.id){t.hidden=l.media.length===0,r.textContent=`${l.media.length}/20개 · ${(l.media.reduce((e,t)=>e+t.size,0)/1024/1024).toFixed(1)} MB`;for(let t of l.media){let r=document.createElement(`div`);r.className=`media-item`;let l=document.createElement(`img`);l.alt=`첨부 이미지 미리보기`,e.imageSrc(t.url).then(e=>{c===o&&(l.src=e)}).catch(()=>{l.alt=`이미지를 불러오지 못했습니다.`});let u=document.createElement(`span`);u.textContent=`${t.mime.replace(`image/`,``).toUpperCase()} · ${(t.size/1024).toFixed(0)} KB · ${t.used?`사용 중`:`미사용`}`;let d=document.createElement(`button`);d.type=`button`,d.textContent=`삭제`,d.dataset.used=String(t.used),d.disabled=t.used||e.isLocked(),d.addEventListener(`click`,()=>{e.isLocked()||e.current()?.id!==a.id||(s={draftId:a.id,file:t},i.returnValue=``,i.showModal())}),r.append(l,u,d),n.append(r)}}}async function l(){if(!e.isLocked()){e.lock(!0);try{await e.save(),await c()}finally{e.lock(!1)}}}return a.addEventListener(`click`,()=>void l().catch(e.report)),i.addEventListener(`close`,()=>{let t=s;s=null,i.returnValue===`delete`&&t&&!e.isLocked()&&e.current()?.id===t.draftId&&(async()=>{e.lock(!0);try{await e.save();let n=await e.api(`/api/drafts/${t.draftId}/media/${t.file.id}`,{method:`DELETE`,body:JSON.stringify({version:e.current().version})});e.accept(n.draft),e.release(t.file.url),await c()}finally{e.lock(!1)}})().catch(e.report)}),{changed:()=>{o++,t.hidden=!0,s=null,n.replaceChildren(),r.textContent=``,c().catch(e.report)},setLocked:e=>{a.disabled=e;for(let t of n.querySelectorAll(`button`))t.disabled=e||t.dataset.used===`true`}}}document.getElementById(`workspace`)||document.body.insertAdjacentHTML(`afterbegin`,`<header class="writer-header">
  <a class="brand" href="https://yonayonay.github.io"><span id="admin-site-title">사이트 관리</span><span> / admin</span></a>
  <div class="header-actions"><span id="save-status" role="status">연결 중</span><button id="logout" hidden>로그아웃</button></div>
</header>
<main class="writer-main">
  <section id="login-screen" hidden>
    <h1>관리자 로그인</h1>
    <a id="login-link" href="#login-screen">GitHub로 로그인</a>
    <p id="login-message" class="muted" role="status"></p>
  </section>
  <nav id="admin-nav" class="admin-nav" aria-label="관리 메뉴" hidden>
    <button id="library-toggle" type="button" aria-controls="library" aria-expanded="true" aria-label="목록 접기" title="목록 접기">
      <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
        <rect x="1.75" y="3" width="16.5" height="14" rx="2" />
        <path d="M7 3v14" />
        <path class="library-chevron" d="m14 7-3 3 3 3" />
      </svg>
    </button>
    <div class="admin-nav-group" role="group" aria-label="콘텐츠">
      <button id="manage-posts" aria-pressed="true">글</button>
      <button id="manage-books" aria-pressed="false">책장</button>
      <button id="manage-projects" aria-pressed="false">프로젝트</button>
    </div>
    <button id="nav-more" aria-expanded="false" aria-controls="nav-extra">더보기 <span aria-hidden="true">⌄</span></button>
    <div id="nav-extra">
      <div class="admin-nav-group" role="group" aria-label="분류"><button id="manage-categories" aria-pressed="false">카테고리</button></div>
      <div class="admin-nav-group" role="group" aria-label="자료">
        <button id="manage-resources" aria-pressed="false">유용한 자료</button>
        <button id="manage-favorites" aria-pressed="false">즐겨찾기</button>
      </div>
      <div class="admin-nav-group" role="group" aria-label="소개">
        <button id="manage-about" aria-pressed="false">소개·프로필</button>
        <button id="manage-description" aria-pressed="false">블로그 소개</button>
      </div>
      <div class="admin-nav-group" role="group" aria-label="운영">
        <button id="manage-site" aria-pressed="false">사이트 설정</button>
        <button id="manage-privacy" aria-pressed="false">개인정보 안내</button>
      </div>
      <a href="https://yonayonay.github.io/" target="_blank" rel="noreferrer">블로그 보기 ↗</a>
    </div>
  </nav>
  <div id="session-alert" class="admin-alert" role="alert" hidden>
    <span id="session-message"></span><button id="sign-in-again">다시 로그인</button>
  </div>
  <div id="deployment" class="admin-alert" role="status" hidden>
    <span id="deployment-message"></span>
    <a id="deployment-run" target="_blank" rel="noopener noreferrer">배포 기록</a>
    <a id="deployment-open" target="_blank" rel="noopener noreferrer" hidden>사이트 보기</a>
    <button id="deployment-retry" hidden>배포 재시도</button><button id="deployment-check">다시 확인</button
    ><button id="deployment-close" aria-label="배포 알림 닫기">닫기</button>
  </div>
  <section id="settings-panel" class="manager-panel" aria-labelledby="manager-heading" hidden>
    <header class="manager-header">
      <div>
        <h1 id="manager-heading">카테고리</h1>
        <p id="manager-description"></p>
      </div>
      <div class="manager-actions">
        <button id="settings-download">내려받기</button><button id="settings-reload">다시 불러오기</button
        ><button id="settings-save" class="primary" disabled>저장하고 반영</button>
      </div>
    </header>
    <p id="settings-status" role="status" class="manager-status">설정을 불러오는 중입니다.</p>
    <fieldset id="settings-fields" disabled>
      <div id="site-manager" hidden><div id="site-fields" class="settings-grid"></div></div>
      <div id="resources-manager" hidden><div id="resources-fields" class="settings-grid"></div></div>
      <div id="privacy-manager" hidden>
        <p>최종 수정: <output id="privacy-updated"></output></p>
        <div id="privacy-fields" class="settings-grid"></div>
      </div>
      <div id="blog-description-manager" class="settings-grid" hidden>
        <label>영어 소개 문구 *<textarea id="blog-description-en" rows="3" maxlength="500" required></textarea></label>
        <label>한국어 소개 문구 *<textarea id="blog-description-ko" rows="3" maxlength="500" required></textarea></label>
        <label>영어 검색 설명 *<textarea id="seo-description-en" rows="3" maxlength="500" required></textarea></label>
        <label>한국어 검색 설명 *<textarea id="seo-description-ko" rows="3" maxlength="500" required></textarea></label>
        <p class="muted">검색 설명은 검색 결과와 공유 미리보기에 사용됩니다. 화면 상단의 소개 문구와 별도로 설정할 수 있습니다.</p>
      </div>
      <div id="category-manager">
        <div id="category-groups"></div>
        <button id="add-category">＋ 상위 카테고리 추가</button>
      </div>
      <div id="favorites-manager" hidden>
        <div id="favorite-groups"></div>
        <button id="add-favorite-group">＋ 즐겨찾기 그룹 추가</button>
      </div>
    </fieldset>
  </section>
  <div id="workspace" class="workspace" data-collection="blog" hidden>
    <aside id="library" class="library" aria-labelledby="library-heading">
      <div class="library-heading">
        <h2 id="library-heading">글 목록</h2>
        <button id="new-post" disabled>＋ 새 글</button>
      </div>
      <div class="library-filters">
        <label class="sr-only" id="library-search-label" for="search">글 찾기</label>
        <input id="search" type="search" placeholder="제목 또는 주소로 검색" />
        <select id="language-filter" aria-label="목록 언어">
          <option value="all">모든 언어</option>
          <option value="en">English</option>
          <option value="ko">한국어</option>
        </select>
      </div>
      <div class="library-tabs" role="group" aria-label="글 목록 선택">
        <button id="draft-tab" aria-pressed="true">초안 <span></span></button>
        <button id="post-tab" aria-pressed="false">발행됨 <span></span></button>
        <button id="unpublished-tab" aria-pressed="false">발행 취소 <span></span></button>
        <button id="trash-tab" aria-pressed="false">휴지통 <span></span></button>
        <button id="orphan-tab" aria-pressed="false" hidden>원본 확인 <span></span></button>
      </div>
      <p id="library-note" class="muted" hidden></p>
      <div id="post-list" class="post-list" aria-live="polite"></div>
    </aside>
    <section class="writing-area" aria-label="글 편집">
      <div id="empty" class="empty">
        <h2 id="empty-heading">글을 선택하세요</h2>
        <p id="empty-description">새 글을 작성하거나 목록에서 수정할 글을 선택하세요.</p>
      </div>
      <div id="editor" hidden>
        <div class="editor-actions">
          <span id="document-state">비공개 초안</span>
          <div>
            <button id="unpublish" hidden>발행 취소</button><button id="delete-draft">초안 휴지통으로</button><button id="download">내려받기</button>
          </div>
          <div class="save-actions">
            <span id="mobile-status"></span><button id="mobile-list">목록</button><button id="save">초안 저장</button
            ><button class="primary" id="publish">발행하기</button>
          </div>
        </div>
        <div id="notice" role="status" hidden></div>
        <div class="editor-basics">
          <div class="post-meta-row" id="title-row">
            <label><span id="title-label">게시글 제목</span><input id="title" class="title-input" maxlength="300" /></label>
            <label id="book-author-field" hidden>저자<input id="book-author" maxlength="2000" /></label>
            <div id="blog-category-field" class="category-selector">
              <label
                ><span>상위 분류 *</span
                ><select id="category-parent" required>
                  <option value="">상위 분류를 선택하세요</option>
                </select></label
              >
              <label
                ><span>하위 분류 *</span
                ><select id="category" required>
                  <option value="">하위 분류를 선택하세요</option>
                </select></label
              >
            </div>
          </div>
          <div class="language-row">
            <label id="language-field"
              ><span class="sr-only">콘텐츠 언어</span
              ><select id="content-language">
                <option value="en">English</option>
                <option value="ko">한국어</option>
              </select></label
            >
            <label id="pinned-field"><input id="pinned" type="checkbox" />공지로 고정 (최대 5개)</label>
            <button id="add-translation" type="button">번역 추가</button>
            <div id="about-languages" hidden>
              <button id="about-en" type="button">English 소개</button><button id="about-ko" type="button">한국어 소개</button>
            </div>
          </div>
        </div>
        <label id="project-link-field" class="summary-field" hidden
          ><span>프로젝트 링크 *</span
          ><input id="project-link" type="url" inputmode="url" placeholder="https://example.com" maxlength="2000" required
        /></label>
        <label class="summary-field"
          ><span id="description-label">한 줄 요약</span><input id="description" class="description-input" maxlength="1000"
        /></label>
        <div id="body-toolbar" class="editor-toolbar">
          <strong id="body-label">본문</strong>
          <div role="group" aria-label="편집 보기">
            <button id="write-tab" aria-pressed="true">서식 편집</button><button id="source-tab" aria-pressed="false">원문</button
            ><button id="preview-tab" aria-pressed="false">미리보기</button>
          </div>
          <div><button id="source-attach" hidden>이미지 첨부</button><span id="word-count" class="muted">0자</span></div>
        </div>
        <div id="write-panel" class="body-shell">
          <fieldset id="rich-toolbar" class="format-toolbar" aria-label="본문 서식 도구">
            <div class="tool-group">
              <select id="block-style" aria-label="문단 스타일">
                <option value="0">본문</option>
                <option value="1">제목 1</option>
                <option value="2">제목 2</option>
                <option value="3">제목 3</option>
                <option value="4">제목 4</option>
              </select>
              <select id="font-family" aria-label="글꼴">
                <option value="">기본 글꼴</option>
                <option value="sans-serif">고딕</option>
                <option value="Georgia, serif">명조</option>
                <option value="ui-monospace, monospace">고정폭</option>
              </select>
              <select id="font-size" aria-label="글자 크기">
                <option>12px</option>
                <option>14px</option>
                <option selected>16px</option>
                <option>18px</option>
                <option>24px</option>
                <option>32px</option>
                <option>48px</option>
              </select>
              <select id="line-height" aria-label="줄 간격">
                <option value="1.4">줄 1.4</option>
                <option value="1.7" selected>줄 1.7</option>
                <option value="2">줄 2.0</option>
              </select>
            </div>
            <div class="tool-group">
              <button type="button" data-command="bold" data-mark="bold" aria-pressed="false" aria-label="굵게 (⌘/Ctrl+B)" title="굵게 (⌘/Ctrl+B)">
                <strong>B</strong></button
              ><button
                type="button"
                data-command="italic"
                data-mark="italic"
                aria-pressed="false"
                aria-label="기울임 (⌘/Ctrl+I)"
                title="기울임 (⌘/Ctrl+I)"
              >
                <em>I</em></button
              ><button
                type="button"
                data-command="underline"
                data-mark="underline"
                aria-pressed="false"
                aria-label="밑줄 (⌘/Ctrl+U)"
                title="밑줄 (⌘/Ctrl+U)"
              >
                <u>U</u></button
              ><button type="button" data-command="strike" data-mark="strike" aria-pressed="false" aria-label="취소선" title="취소선"><s>S</s></button
              ><button type="button" data-command="code" data-mark="code" aria-pressed="false" aria-label="인라인 코드" title="인라인 코드">
                <svg
                  viewBox="0 0 24 24"
                  width="18"
                  height="18"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.7"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="m8 7-5 5 5 5m8-10 5 5-5 5m-2-13-4 16" />
                </svg></button
              ><button type="button" data-command="codeBlock" data-mark="codeBlock" aria-pressed="false" aria-label="코드 블록" title="코드 블록">
                <span>{ }</span>
              </button>
            </div>
            <div class="tool-group">
              <label class="color-tool" title="글자색"
                ><span aria-hidden="true">A</span><input id="text-color" type="color" value="#202720" aria-label="글자색" /></label
              ><button type="button" data-command="highlight" data-mark="highlight" aria-pressed="false" aria-label="형광펜" title="형광펜">
                <svg
                  viewBox="0 0 24 24"
                  width="18"
                  height="18"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.7"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="m15 3 6 6-9 9-6-6 9-9zM6 12l-3 6 3 3 6-3M2 22h20" />
                </svg>
              </button>
            </div>
            <div class="tool-group">
              <button type="button" data-align="left" aria-pressed="false" aria-label="왼쪽 정렬" title="왼쪽 정렬">
                <svg
                  viewBox="0 0 24 24"
                  width="18"
                  height="18"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.7"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M4 5h16M4 10h10M4 15h16M4 20h10" />
                </svg></button
              ><button type="button" data-align="center" aria-pressed="false" aria-label="가운데 정렬" title="가운데 정렬">
                <svg
                  viewBox="0 0 24 24"
                  width="18"
                  height="18"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.7"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M4 5h16M7 10h10M4 15h16M7 20h10" />
                </svg></button
              ><button type="button" data-align="right" aria-pressed="false" aria-label="오른쪽 정렬" title="오른쪽 정렬">
                <svg
                  viewBox="0 0 24 24"
                  width="18"
                  height="18"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.7"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M4 5h16M10 10h10M4 15h16M10 20h10" />
                </svg></button
              ><button type="button" data-align="justify" aria-pressed="false" aria-label="양쪽 정렬" title="양쪽 정렬">
                <svg
                  viewBox="0 0 24 24"
                  width="18"
                  height="18"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.7"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M4 5h16M4 10h16M4 15h16M4 20h16" />
                </svg>
              </button>
            </div>
            <div class="tool-group">
              <button
                type="button"
                data-command="bulletList"
                data-mark="bulletList"
                aria-pressed="false"
                aria-label="글머리 기호 목록"
                title="글머리 기호 목록"
              >
                <svg
                  viewBox="0 0 24 24"
                  width="18"
                  height="18"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.7"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M9 5h11M9 12h11M9 19h11" />
                  <circle cx="4" cy="5" r="1" />
                  <circle cx="4" cy="12" r="1" />
                  <circle cx="4" cy="19" r="1" />
                </svg></button
              ><button type="button" data-command="orderedList" data-mark="orderedList" aria-pressed="false" aria-label="번호 목록" title="번호 목록">
                <svg
                  viewBox="0 0 24 24"
                  width="18"
                  height="18"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.7"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M10 5h10M10 12h10M10 19h10M3 3h1v5M3 13c3-3 5 0 0 5h3" />
                </svg></button
              ><button type="button" data-command="blockquote" data-mark="blockquote" aria-pressed="false" aria-label="인용" title="인용">
                <svg
                  viewBox="0 0 24 24"
                  width="18"
                  height="18"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.7"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M5 6h5v8H5zm9 0h5v8h-5zM10 14c0 4-2 5-4 5m13-5c0 4-2 5-4 5" />
                </svg></button
              ><button type="button" data-command="rule" aria-label="구분선" title="구분선">
                <svg
                  viewBox="0 0 24 24"
                  width="18"
                  height="18"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.7"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M4 12h16" />
                </svg>
              </button>
            </div>
            <div class="tool-group">
              <button type="button" id="rich-link" aria-label="링크 추가" title="링크 추가">
                <svg
                  viewBox="0 0 24 24"
                  width="18"
                  height="18"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.7"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M10 8H7a4 4 0 0 0 0 8h3m4-8h3a4 4 0 0 1 0 8h-3m-6-4h8" />
                </svg></button
              ><button type="button" id="rich-unlink" aria-label="링크 제거" title="링크 제거">
                <svg
                  viewBox="0 0 24 24"
                  width="18"
                  height="18"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.7"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="m3 3 18 18M10 8H7a4 4 0 0 0 0 8h3m4-8h3a4 4 0 0 1 3 7" />
                </svg></button
              ><button type="button" id="attach" aria-label="이미지 첨부" title="이미지 첨부 · 두 장을 선택하면 나란히 배치합니다">
                <svg
                  viewBox="0 0 24 24"
                  width="18"
                  height="18"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.7"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <rect x="3" y="3" width="18" height="18" rx="2" />
                  <circle cx="8" cy="8" r="1" />
                  <path d="m3 17 6-6 5 5 4-4 3 3" />
                </svg></button
              ><button type="button" id="rich-image-url" aria-label="URL 이미지" title="URL 이미지"><span class="tool-text">URL 이미지</span></button
              ><button type="button" id="rich-video" title="YouTube 영상 추가"><span class="tool-text">영상 추가</span></button
              ><button type="button" id="rich-table" aria-label="표 추가" title="표 추가">
                <svg
                  viewBox="0 0 24 24"
                  width="18"
                  height="18"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.7"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <rect x="3" y="3" width="18" height="18" rx="2" />
                  <path d="M3 9h18M3 15h18M9 3v18M15 3v18" />
                </svg></button
              ><button type="button" data-command="clear" aria-label="서식 지우기" title="서식 지우기">
                <svg
                  viewBox="0 0 24 24"
                  width="18"
                  height="18"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.7"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="m15 3 6 6-11 11H5l-3-3L15 3zm-9 9 6 6M10 20h11" />
                </svg>
              </button>
            </div>
            <div class="tool-group">
              <button type="button" data-command="undo" id="rich-undo" aria-label="실행 취소 (⌘/Ctrl+Z)" title="실행 취소 (⌘/Ctrl+Z)">
                <svg
                  viewBox="0 0 24 24"
                  width="18"
                  height="18"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.7"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="m8 5-5 5 5 5M3 10h11a6 6 0 0 1 0 12" />
                </svg></button
              ><button type="button" data-command="redo" id="rich-redo" aria-label="다시 실행 (⌘/Ctrl+Shift+Z)" title="다시 실행 (⌘/Ctrl+Shift+Z)">
                <svg
                  viewBox="0 0 24 24"
                  width="18"
                  height="18"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.7"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="m16 5 5 5-5 5M21 10H10a6 6 0 0 0 0 12" />
                </svg></button
              ><select id="table-action" aria-label="표 편집" disabled>
                <option value="">표 작업</option>
                <option value="row">행 추가</option>
                <option value="column">열 추가</option>
                <option value="deleteRow">행 삭제</option>
                <option value="deleteColumn">열 삭제</option>
                <option value="header">머리글 행 전환</option>
                <option value="merge">셀 합치기</option>
                <option value="split">셀 나누기</option>
                <option value="delete">표 삭제</option>
              </select>
            </div>
            <div class="tool-group" id="image-layout-tools" hidden>
              <label id="image-presets"
                >이미지 너비
                <select id="image-width">
                  <option value="">원래 크기</option>
                  <option value="pixels" disabled>픽셀 지정</option>
                  <option value="25">25%</option>
                  <option value="50">50%</option>
                  <option value="75">75%</option>
                  <option value="100">100%</option>
                </select>
              </label>
              <label for="media-pixels">너비 (px)</label>
              <input id="media-pixels" type="number" min="1" step="1" inputmode="numeric" placeholder="자동" />
              <button type="button" id="image-caption" class="image-layout-button">캡션 추가</button>
              <button type="button" id="image-pair" class="image-layout-button">다음 이미지와 나란히</button>
            </div>
          </fieldset>
          <div id="rich-body" class="rich-body markdown-body"></div>
          <div id="source-panel" hidden>
            <label class="sr-only" for="body">본문 원문</label
            ><textarea id="body" placeholder="Markdown 또는 HTML 원문을 입력하세요." spellcheck="false"></textarea>
          </div>
        </div>
        <input id="image-file" type="file" multiple accept="image/png,image/jpeg,image/webp,image/gif" hidden />
        <p id="rich-note" class="muted" hidden></p>
        <article id="preview-panel" class="post-preview" hidden>
          <header class="post-header">
            <h1 id="preview-title"></h1>
            <p id="preview-date"></p>
            <div id="preview-tags" class="tags"></div>
          </header>
          <img id="preview-cover" class="preview-cover" alt="표지 미리보기" hidden />
          <p id="preview-bio" hidden></p>
          <div id="preview-body" class="post-body markdown-body"></div>
        </article>
        <section id="collection-settings" aria-label="상세 정보" class="post-settings" hidden>
          <fieldset id="collection-fields" class="settings-grid"></fieldset>
          <div id="cover-controls" class="cover-controls">
            <button id="cover-attach" type="button">표지 이미지 첨부</button>
            <input id="cover-image-file" type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden />
            <p class="muted">최대 5MB</p>
            <div class="cover-status-panel">
              <img id="cover-thumbnail" class="cover-thumbnail" alt="표지 이미지 확인" hidden />
              <p id="cover-status" role="status"></p>
            </div>
          </div>
        </section>
        <section class="post-settings" aria-label="발행 설정" id="extra-settings">
          <div class="settings-grid">
            <label>번역 연결 주소<input id="translation-key" maxlength="200" placeholder="한·영 버전에 같은 값 사용" /></label>
            <label><span id="tags-label">태그</span><input id="tags" placeholder="astro, 기록, 개발" /></label>
            <label id="blog-date-field"><span id="date-label">날짜</span><input id="date" type="date" /></label>
            <label
              ><span id="slug-label">글 주소</span><input id="slug" placeholder="my-first-post" pattern="[a-z0-9]+(-[a-z0-9]+)*" /><small
                >제목에서 자동 생성</small
              ></label
            >
          </div>
        </section>
        <section id="media-manager" class="media-manager" hidden>
          <h3>첨부 이미지 관리</h3>
          <button id="media-refresh" type="button">저장하고 목록 새로고침</button>
          <p id="media-count" role="status"></p>
          <div id="media-list" class="media-list"></div>
        </section>
      </div>
    </section>
  </div>
</main>
<dialog id="publish-dialog">
  <form method="dialog">
    <span class="eyebrow">PUBLISH</span>
    <h2 id="publish-heading">이 글을 발행할까요?</h2>
    <p id="publish-summary"></p>
    <p id="publish-url" dir="ltr"></p>
    <div id="publish-issues" role="alert"></div>
    <p>작성한 내용과 사용한 이미지가 공개됩니다.<br />사이트에 반영되기까지 잠시 걸릴 수 있습니다.</p>
    <div class="dialog-actions"><button value="cancel">계속 작성</button><button class="primary" value="publish">발행하기</button></div>
  </form>
</dialog>

<dialog id="delete-dialog">
  <form method="dialog">
    <h2>이 작업본을 휴지통으로 옮길까요?</h2>
    <p id="delete-draft-title"></p>
    <p>작업본과 비공개 첨부 이미지는 휴지통에서 복원할 수 있습니다.<br />발행된 글과 공개 이미지는 그대로 유지됩니다.</p>
    <div class="dialog-actions"><button value="cancel">취소</button><button value="trash">휴지통으로 이동</button></div>
  </form>
</dialog>

<dialog id="unpublish-dialog">
  <form method="dialog">
    <h2>이 콘텐츠의 발행을 취소할까요?</h2>
    <p>배포가 끝나면 사이트의 목록과 상세 페이지에서 숨겨집니다. 작업본은 유지되며 같은 주소로 다시 발행할 수 있습니다.</p>
    <p>이미 공개된 본문과 이미지는 공개 저장소와 기록에 남습니다. 민감한 정보의 영구 삭제 기능은 아닙니다.</p>
    <div class="dialog-actions"><button value="cancel">취소</button><button value="unpublish">발행 취소</button></div>
  </form>
</dialog>

<dialog id="media-delete-dialog">
  <form method="dialog">
    <h2>미사용 첨부 이미지를 삭제할까요?</h2>
    <p>이 작업본의 비공개 첨부에서 영구 삭제됩니다. 다시 사용하려면 이미지를 새로 첨부해야 합니다.</p>
    <div class="dialog-actions"><button value="cancel">취소</button><button value="delete">이미지 삭제</button></div>
  </form>
</dialog>

<dialog id="insert-dialog">
  <form id="insert-form">
    <h2 id="insert-heading">링크 추가</h2>
    <label id="insert-url-field">주소<input id="insert-url" type="text" placeholder="https://example.com" maxlength="2000" /></label>
    <label id="insert-alt-field" hidden>이미지 설명<input id="insert-alt" type="text" maxlength="300" /></label>
    <div id="insert-table-fields" class="settings-grid" hidden>
      <label>행<input id="table-rows" type="number" min="1" max="10" value="3" /></label
      ><label>열<input id="table-columns" type="number" min="1" max="10" value="3" /></label>
    </div>
    <p id="insert-error" class="muted" role="status"></p>
    <div class="dialog-actions"><button id="insert-cancel" type="button">취소</button><button class="primary" type="submit">추가</button></div>
  </form>
</dialog>
`);var ut=w(`library`),dt=w(`library-toggle`),ft=`writer.library-collapsed`;function T(e){ut.hidden=e,dt.setAttribute(`aria-expanded`,String(!e)),dt.title=e?`목록 펼치기`:`목록 접기`,dt.setAttribute(`aria-label`,dt.title)}T(sessionStorage.getItem(ft)===`true`),dt.addEventListener(`click`,()=>{T(!ut.hidden),sessionStorage.setItem(ft,String(ut.hidden))});var pt=w(`nav-more`);function mt(){return window.matchMedia?.(`(max-width: 800px)`).matches??!1}function ht(){T(!1),ut.scrollIntoView?.({block:`start`})}pt.onclick=()=>pt.setAttribute(`aria-expanded`,String(pt.getAttribute(`aria-expanded`)!==`true`)),w(`admin-nav`).addEventListener(`keydown`,e=>{e.key===`Escape`&&(pt.setAttribute(`aria-expanded`,`false`),pt.focus())}),w(`mobile-list`).onclick=ht;var E=document.querySelector(`meta[name="writer-api"]`)?.content??``,gt=`writer.login-nonce`,_t=`writer.session`,vt=`writer.resume`,yt=new URLSearchParams(location.hash.slice(1));if(E&&yt.has(`session`)){let e=yt.get(`session`)??``,t=sessionStorage.getItem(gt);t&&yt.get(`state`)===t&&/^[a-f0-9]{64}$/.test(e)&&sessionStorage.setItem(_t,e),sessionStorage.removeItem(gt),history.replaceState(null,``,location.pathname)}var bt=E?sessionStorage.getItem(_t)??``:``,xt=new Map,D=w(`title`),St=w(`book-author`),Ct=w(`project-link`),wt=w(`description`),O=w(`body`),k=w(`category`),Tt=w(`tags`),A=w(`pinned`),j=w(`date`),Et=w(`content-language`),Dt=w(`translation-key`),Ot=w(`language-filter`),M=w(`slug`),kt=``,N=null,P=!1,F=!1,I=!1,L=!1,At=null,jt=null,R,z=[],Mt=[],B=null,Nt=new Set,V=`draft`,Pt=0,H=`blog`,Ft=class extends Error{status;constructor(e,t){super(e),this.status=t}};async function U(e,t={}){let n=new Headers(t.headers);t.body&&typeof t.body==`string`&&n.set(`Content-Type`,`application/json`),kt&&n.set(`X-CSRF-Token`,kt),bt&&n.set(`Authorization`,`Bearer ${bt}`);let r=await fetch(`${E}${e}`,{...t,headers:n,credentials:E?`omit`:`same-origin`}),i=await r.json().catch(()=>{throw new Ft(`서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.`,r.status)});if(r.status===401&&e!==`/api/session`){let e=w(`session-alert`);e.hidden&&(e.hidden=!1,e.scrollIntoView?.({block:`nearest`})),w(`session-message`).textContent=`로그인이 만료되었습니다. 작성 중인 글은 이 탭에서 복구할 수 있습니다.`}if(!r.ok)throw new Ft(i.error??`요청을 처리하지 못했습니다.`,r.status);return i}var It=rt(U),Lt=Ge(U,()=>L?Promise.resolve(!1):Gt(),zt,It.start),W=Xe({onChange:Kt,onComposition:e=>{clearTimeout(R),e&&q(`작성 중…`)},upload:on,imageSrc:Bt,report:Y}),G=ge(Kt),Rt=lt({api:U,current:()=>N,isLocked:()=>I,lock:X,save:Q,accept:e=>{N=e,q(`미사용 첨부 이미지를 삭제했습니다.`)},imageSrc:Bt,release:e=>{xt.get(e)?.then(e=>URL.revokeObjectURL(e)),xt.delete(e)},report:Y});function K(e){L=e,w(`editor`).inert=e,w(`editor`).setAttribute(`aria-busy`,String(e))}async function zt(e){if(L)return!1;if(H===e)return!0;K(!0),Pt++;let t=document.querySelectorAll(`#admin-nav button[id^=manage-]`);t.forEach(e=>{e.disabled=!0});try{let t=await Zt(e),n=t.drafts.find(e=>e.sourcePath===`_pages/about.md`),r=e===`about`?n?await U(`/api/drafts/${n.id}`):await U(`/api/posts/open`,{method:`POST`,body:JSON.stringify({path:`_pages/about.md`})}):null;return H=e,N=null,P=!1,F=!1,clearTimeout(R),B=null,Mt=[],mt()&&T(!1),Xt(`draft`),z=t.drafts,Nt=new Set(t.trashedPaths),w(`search`).value=``,w(`editor`).hidden=!0,w(`empty`).hidden=!1,et(e,{category:k,description:wt}),G.load(e,{}),r?Z(r):$(!1,t).catch(Y),$t(),q(r?`모든 변경사항 저장됨`:`연결됨`),!0}catch(e){return Y(e),!1}finally{K(!1),t.forEach(e=>{e.disabled=!1})}}async function Bt(e){return e.startsWith(`/assets/`)?`https://yonayonay.github.io${e}`:e.startsWith(`/api/media/`)?(xt.has(e)||xt.set(e,fetch(`${E}${e}`,{headers:bt?{Authorization:`Bearer ${bt}`}:{},credentials:E?`omit`:`same-origin`}).then(async e=>{if(!e.ok)throw Error(`이미지를 불러오지 못했습니다.`);return URL.createObjectURL(await e.blob())})),xt.get(e)):e}function q(e){w(`save-status`).textContent=e,w(`mobile-status`).textContent=e===`모든 변경사항 저장됨`?`저장됨`:e}function J(e){let t=w(`notice`);delete t.dataset.error,t.textContent=e,t.hidden=!1}function Y(e){let t=e instanceof Error?e.message:`요청을 처리하지 못했습니다.`;P&&Ut(),q(w(`editor`).hidden?t:P?`저장 실패`:`확인 필요`),J(t)}function Vt(){let e=N.document;if(H===`projects`){let t=G.read(e.metadata);return Ct.value.trim()?t.redirect=Ct.value.trim():delete t.redirect,{...e,metadata:t,title:D.value,description:wt.value,slug:e.slug||(D.value.trim()?`${Qe(D.value).replace(/^-|-$/g,``)||`project`}-${N.id.slice(0,8)}`:``)}}let t={...G.read(e.metadata),lang:Et.value};return H===`books`&&(St.value.trim()?t.author=St.value.trim():delete t.author),H===`blog`&&(A.checked?t.pinned=!0:delete t.pinned),Dt.value.trim()?t.translation_key=Dt.value.trim():delete t.translation_key,{...N.document,collection:H,metadata:t,title:D.value,description:wt.value,body:W.getBody(),category:H===`blog`?k.value:``,date:j.value,slug:M.value,tags:Tt.value.split(`,`).map(e=>e.trim()).filter(Boolean)}}function X(e){I=e,W.setLocked(e),G.setLocked(e),Rt.setLocked(e);for(let t of[`save`,`publish`,`unpublish`,`delete-draft`,`attach`,`source-attach`,`cover-attach`,`new-post`,`logout`,`add-translation`,`about-en`,`about-ko`])w(t).disabled=e;w(`publish`).disabled=e||At!==null&&At===N?.id,w(`add-translation`).disabled=e||!N?.document.sourcePath;for(let t of[D,St,Ct,wt,O,k,Tt,A,j,M,Et,Dt])t.disabled=e;w(`category-parent`).disabled=e,N?.document.sourcePath&&(M.disabled=!0,Et.disabled=e||H!==`blog`,j.disabled=!0)}function Z(e){clearTimeout(R),N=e,P=!1,F=!1;let t=e.document;H=_(t),et(H,{category:k,description:wt}),G.load(H,t.metadata),Et.value=x(t),Dt.value=S(t),Et.disabled=I||!!t.sourcePath&&H!==`blog`,Dt.disabled=!1,w(`add-translation`).hidden=!t.sourcePath||H===`about`,w(`add-translation`).disabled=!t.sourcePath,D.value=t.title,wt.value=t.description,St.value=String(t.metadata.author??``),H===`projects`?(Ct.value=String(t.metadata.redirect??``),w(`rich-note`).hidden=!0):W.load(t.body),j.value=t.date,At=null,w(`publish`).disabled=I,A.disabled=I,A.checked=t.metadata.pinned===!0,Tt.value=t.tags.join(`, `),M.value=t.slug,H===`blog`&&![...k.options].some(e=>e.value===t.category)&&k.add(new Option(t.category,t.category)),k.value=t.category,w(`editor`).hidden=!1,mt()&&H!==`about`&&T(!0),Lt.refreshCategories(),M.required=!t.sourcePath,w(`slug-label`).textContent=M.required?`글 주소 *`:`글 주소`,j.required=H===`blog`&&!t.sourcePath,w(`date-label`).textContent=j.required?`날짜 *`:`날짜`,M.disabled=!!t.sourcePath,j.disabled=!!t.sourcePath,k.disabled=!1,w(`empty`).hidden=!0,w(`editor`).hidden=!1,w(`notice`).hidden=!0,Qt(),w(`unpublish`).hidden=!t.sourcePath||H===`about`||t.metadata.draft===!0,Rt.changed(),q(e.version===0?`새 초안`:`모든 변경사항 저장됨`),Yt(!1),Jt(),$t()}var Ht=`writer.unsaved.v1`;function Ut(){if(!N||!P)return!0;try{return sessionStorage.setItem(Ht,JSON.stringify({...N,document:Vt()})),!0}catch{return J(`임시 복구본을 보관하지 못했습니다. 이동 전 내용을 내려받아 주세요.`),!1}}w(`sign-in-again`).onclick=()=>{(!Lt.isDirty()||window.confirm(`저장하지 않은 사이트 설정은 복구되지 않습니다. 설정을 내려받으셨나요?`))&&(I||L||jt?J(`진행 중인 작업이 끝난 뒤 다시 로그인해 주세요.`):Ut()&&(clearTimeout(R),P=!1,sessionStorage.removeItem(_t),E?fn():location.href=`/auth/login`))};async function Wt(){let e=sessionStorage.getItem(Ht);if(!e)return;let t=JSON.parse(e);if(!await zt(_(t.document)))return;let n=null;if(t.version!==0)try{n=await U(`/api/drafts/`+t.id)}catch{Z(t),P=F=!0,q(`복구본 확인 필요`),J(`서버 원본을 확인할 수 없습니다. 복구본을 내려받아 보관한 뒤 다시 연결해 주세요.`);return}n&&JSON.stringify(n.document)===JSON.stringify(t.document)?(sessionStorage.removeItem(Ht),Z(n)):(Xt(t.document.sourcePath?t.document.metadata.draft===!0?`unpublished`:`post`:`draft`),Z(t),P=!0,F=!!n&&t.version!==n.version,F?(q(`복구본 확인 필요`),J(`서버에도 변경이 있어 자동 저장을 멈췄습니다. 복구본을 내려받은 뒤 목록에서 서버 버전을 다시 열어 주세요.`)):(q(`복구됨 · 저장 필요`),J(`이 탭에서 저장하지 못한 글을 복구했습니다. 내용을 확인한 뒤 저장해 주세요.`)))}async function Q(){if(jt)return await jt,P?Q():void 0;if(!N||!P)return;if(F){let e=Error(`다른 기기의 변경과 충돌했습니다. 먼저 내용을 내려받고 목록에서 초안을 다시 열어 주세요.`);throw Y(e),e}let e=Vt(),t=N.id,n=N.version;q(`저장 중…`),jt=(async()=>{let r=n===0?await U(`/api/drafts`,{method:`POST`,body:JSON.stringify({document:e,clientId:t})}):await U(`/api/drafts/${t}`,{method:`PUT`,body:JSON.stringify({document:e,version:n})});if(N?.id===t&&(N=r,G.acceptSaved(r.document.metadata),P=JSON.stringify(Vt())!==JSON.stringify(e),P?Ut():(sessionStorage.removeItem(Ht),w(`notice`).dataset.error===`save`&&(w(`notice`).hidden=!0)),q(P?`저장 대기 중`:`모든 변경사항 저장됨`)),n===0){z=z.filter(e=>e.id!==r.id),z.unshift({id:r.id,title:e.title,language:x(r.document),sourcePath:null,sourceSha:null,published:!1,updated:r.updated,version:r.version}),$t();return}let i=z.find(e=>e.id===t);i&&(i.title=e.title,i.language=x(r.document),i.updated=r.updated,i.version=r.version,i.contentHash=r.contentHash,$t())})();try{await jt}catch(e){throw e instanceof Ft&&e.status===409&&N?.id===t&&(F=!0),Y(e),w(`notice`).dataset.error=`save`,e}finally{jt=null}}async function Gt(){if(I)return!1;if(F&&P)return window.confirm(`다른 기기의 변경과 충돌해 현재 내용이 저장되지 않았습니다. 내려받기로 내용을 보관한 뒤 이동하세요. 그래도 이동할까요?`)?(sessionStorage.removeItem(Ht),!0):!1;try{return await Q(),P&&await Q(),!P}catch{return!1}}function Kt(){N&&(P=!0,q(W.isComposing()?`작성 중…`:`저장 대기 중`),clearTimeout(R),W.isComposing()||(Ut(),R=setTimeout(()=>{Q().catch(()=>{})},1500),Jt()))}for(let e of[D,St,Ct,wt,O,k,Tt,j,M,Et,Dt])e.addEventListener(`input`,e=>{e instanceof InputEvent&&e.isComposing?(P=!0,clearTimeout(R),q(`작성 중…`)):Kt()});A.addEventListener(`click`,e=>{if(!A.checked){Kt();return}e.preventDefault();let t=N;t&&!I&&(At=t.id,A.disabled=!0,w(`publish`).disabled=!0,(async()=>{try{let e=await U(`/api/posts?collection=blog`);if(At!==t.id||N?.id!==t.id||I||L)return;if(e.posts.filter(e=>e.published&&e.pinned&&e.path!==t.document.sourcePath).length>=5){window.alert(ae);return}A.checked=!0,Kt()}catch(e){N?.id===t.id&&Y(e)}finally{At===t.id&&(At=null,A.disabled=I,w(`publish`).disabled=I)}})())}),O.addEventListener(`compositionstart`,()=>clearTimeout(R)),O.addEventListener(`compositionend`,Kt),D.addEventListener(`blur`,()=>{H!==`projects`&&!N?.document.sourcePath&&!M.value&&D.value.trim()&&(M.value=Qe(D.value)||`${H===`books`?`book`:`post`}-${N.id.slice(0,8)}`,Kt())}),window.addEventListener(`beforeunload`,e=>{Ut(),(P||jt||I||Lt.isDirty())&&e.preventDefault()}),document.addEventListener(`visibilitychange`,()=>{document.hidden&&P&&(Ut(),Q().catch(()=>{}))}),window.addEventListener(`online`,()=>{P&&!F&&Q().catch(()=>{})});function qt(){if(!N||H===`blog`)return;let e=G.read(N.document.metadata),t=v(e),n=w(`cover-thumbnail`),r=w(`cover-status`),i=String(H===`about`?t.image??``:e[H===`books`?`cover`:`img`]??``);i.startsWith(`assets/`)&&(i=`/`+i),i&&!i.includes(`/`)&&(i=`/assets/img/`+i),(n.dataset.source!==i||n.dataset.kind!==H)&&(n.dataset.kind=H,n.dataset.source=i,n.hidden=!0,n.removeAttribute(`src`),i?Se(i)?(r.textContent=`이미지를 불러오는 중…`,n.onload=()=>{n.dataset.source===i&&(r.textContent=``)},n.onerror=()=>{n.dataset.source===i&&(n.hidden=!0,r.textContent=`이미지를 불러올 수 없습니다. 주소를 확인하거나 다시 첨부해 주세요.`)},Bt(i).then(e=>{n.dataset.source===i&&(n.src=e,n.hidden=!1)}).catch(()=>{n.dataset.source===i&&(r.textContent=`이미지를 불러올 수 없습니다. 다시 첨부해 주세요.`)})):r.textContent=`이미지 주소를 확인하거나 첨부 버튼으로 다시 등록해 주세요.`:r.textContent=``)}function Jt(){if(!N||H===`projects`||(w(`word-count`).textContent=`${W.characters().toLocaleString()}자`,qt(),w(`preview-panel`).hidden))return;w(`preview-title`).textContent=D.value||`제목 없는 ${$e[H]}`;let e=G.read(N.document.metadata),t=v(e);H===`about`&&(w(`preview-title`).textContent=String(t.name??Lt.siteTitle())),w(`preview-date`).textContent=H===`blog`?j.value:H===`books`?String(e.date||`발행 시 날짜가 저장됩니다.`):H===`about`?String(t.location??``):[e.category,e.status,e.period,e.role].filter(Boolean).join(` · `);let n=w(`preview-cover`);n.alt=H===`about`?`프로필 사진 미리보기`:`표지 미리보기`;let r=String(H===`about`?t.image??``:e[H===`books`?`cover`:`img`]??``);r.startsWith(`assets/`)&&(r=`/`+r),r&&!r.includes(`/`)&&(r=`/assets/img/`+r),n.hidden=H===`blog`||!Se(r),n.classList.toggle(`preview-avatar`,H===`about`),n.classList.toggle(`preview-avatar--square`,H===`about`&&t.image_circular!==!0),n.dataset.source=r,n.hidden||Bt(r).then(e=>{n.dataset.source===r&&(n.src=e)}).catch(()=>{n.hidden=!0}),w(`preview-bio`).hidden=H!==`about`,w(`preview-bio`).textContent=String(t.bio??`개발하며 배운 것, 캐나다에서의 일상, 관심 있는 것들을 기록합니다.`),w(`preview-tags`).replaceChildren(...Tt.value.split(`,`).filter(e=>e.trim()).map(e=>{let t=document.createElement(`span`);return t.textContent=`#${e.trim()}`,t})),w(`preview-body`).replaceChildren(Ee(W.getBody()));for(let e of w(`preview-body`).querySelectorAll(`img`)){let t=e.getAttribute(`src`)??``;t.startsWith(`/api/media/`)&&e.removeAttribute(`src`),Bt(t).then(t=>{e.isConnected&&(e.src=t)}).catch(()=>{e.alt=`이미지를 불러오지 못했습니다.`})}}function Yt(e){w(`write-panel`).hidden=e||H===`projects`,w(`source-attach`).hidden=e||!W.isSource(),w(`preview-panel`).hidden=!e||H===`projects`,w(`write-tab`).setAttribute(`aria-pressed`,String(!e&&!W.isSource())),w(`source-tab`).setAttribute(`aria-pressed`,String(!e&&W.isSource())),w(`preview-tab`).setAttribute(`aria-pressed`,String(e)),e&&Jt()}w(`write-tab`).addEventListener(`click`,()=>Yt(!1)),w(`source-tab`).addEventListener(`click`,()=>Yt(!1)),w(`preview-tab`).addEventListener(`click`,()=>Yt(!0)),w(`save`).addEventListener(`click`,()=>void Q().catch(()=>{})),w(`download`).addEventListener(`click`,()=>{if(!N)return;let e=Vt(),t=me(e,new Map,!0),n=URL.createObjectURL(new Blob([t],{type:`text/markdown;charset=utf-8`})),r=document.createElement(`a`);r.href=n,r.download=`${H===`blog`?e.date+`-`:``}${e.slug||`draft`}.md`,r.click(),URL.revokeObjectURL(n),J(`본문을 내려받았습니다. 첨부 이미지는 비공개 초안에 보관됩니다.`)});function Xt(e){V=e,Pt++;for(let t of ot)w(t+`-tab`).setAttribute(`aria-pressed`,String(t===e));w(`post-list`).textContent=`목록을 불러오는 중…`,N||(w(`empty-heading`).textContent={trash:`휴지통`,post:`발행된 콘텐츠`,draft:`초안`,unpublished:`발행 취소`,orphan:`원본 확인`}[e],w(`empty-description`).textContent=e===`trash`?`되돌릴 항목의 복원 버튼을 선택하세요.`:`목록에서 편집할 항목을 선택하세요.`)}function Zt(e,t=!1){return U(`/api/drafts?collection=${e}${t?`&trash=1`:``}`)}async function $(e=!1,t){let n=++Pt,r=H!==`about`&&(e||!B),[i,a,o]=await Promise.allSettled([t??Zt(H),Zt(H,!0),r?U(`/api/posts?collection=${H}`):null]);if(n!==Pt)return;if(i.status===`rejected`)throw i.reason;let s=new Map(z.map(e=>[e.id,e]));if(z=i.value.drafts.map(e=>{let t=s.get(e.id);return t&&t.version>e.version?t:e}),Nt=new Set(i.value.trashedPaths),a.status===`fulfilled`&&(Mt=a.value.drafts),o.status===`fulfilled`&&o.value&&(B=o.value.posts),$t(),o.status===`rejected`)throw o.reason;if(a.status===`rejected`)throw a.reason}function Qt(){if(!N)return;let e=N.document,t=e.sourcePath&&e.metadata.draft!==!0,n=st(t?B?.find(t=>t.path===e.sourcePath):void 0,z.find(e=>e.id===N.id));w(`document-state`).textContent=V===`orphan`?`원본 확인 필요`:t?n||`발행됨`:e.sourcePath?`발행 취소됨`:`비공개 초안`,w(`publish`).textContent=H===`about`?`소개 반영하기`:t?`수정사항 발행`:e.sourcePath?`다시 발행`:`발행하기`,w(`save`).textContent=t?`수정본 저장`:`초안 저장`,w(`delete-draft`).textContent=t?`수정본 휴지통으로`:`초안 휴지통으로`}function $t(){Qt();let e=w(`search`).value.trim().toLowerCase(),t=w(`post-list`);t.replaceChildren();let n=ot.map(e=>{let t=ct(e,e===`trash`?Mt:z,B,Nt),n=w(e+`-tab`);return n.querySelector(`span`).textContent=String(t.length),n.hidden=e===`orphan`&&!t.length&&V!==e,t})[ot.indexOf(V)],r=w(`library-note`);r.textContent=V===`orphan`?`저장소에서 원래 경로를 찾지 못했습니다. 작업본은 그대로 보관됩니다.`:V===`unpublished`?`저장소에 비공개로 표시된 글입니다. 처음부터 비공개였던 글도 포함됩니다.`:``,r.hidden=!r.textContent;for(let r of n){if(Ot.value!==`all`&&r.language!==Ot.value||!`${r.title} ${r.draft?.title??``} ${r.path??``} ${r.detail} ${r.change??``}`.toLowerCase().includes(e))continue;let n=document.createElement(`strong`);n.textContent=r.title||`제목 없는 ${$e[H]}`;let i=document.createElement(`small`);if(i.textContent=[Ot.value===`all`&&(r.language===`ko`?`한국어`:`English`),r.detail].filter(Boolean).join(` · `),V===`trash`&&r.draft){let{id:e,version:a}=r.draft,o=document.createElement(`div`);o.className=`post-item trash-item`;let s=document.createElement(`div`);s.append(n,i);let c=document.createElement(`button`);c.type=`button`,c.textContent=`복원`,c.setAttribute(`aria-label`,`${n.textContent} 복원`),c.addEventListener(`click`,()=>void tn(e,a).catch(Y)),o.append(s,c),t.append(o);continue}let a=document.createElement(`button`);if(a.className=`post-item`,a.setAttribute(`aria-current`,String(!!(N&&(N.id===r.draft?.id||r.path&&N.document.sourcePath===r.path)))),a.append(n),r.change){let e=document.createElement(`span`);e.className=`revision-label`,e.textContent=r.change,a.append(e)}i.textContent&&a.append(i),a.addEventListener(`click`,()=>{(r.draft?en(r.draft.id):nn(r.path)).catch(Y)}),t.append(a)}if(!t.childElementCount){let n=document.createElement(`p`);n.className=`muted`,n.textContent=e||Ot.value!==`all`?`조건에 맞는 항목이 없습니다.`:V===`trash`?`휴지통이 비어 있습니다.`:V===`post`?`발행된 항목이 없습니다.`:V===`unpublished`?`발행 취소한 항목이 없습니다.`:V===`orphan`?`확인할 항목이 없습니다.`:`아직 초안이 없습니다.`,t.append(n)}}async function en(e){if(!L){K(!0);try{if(!await Gt())return;Z(await U(`/api/drafts/${e}`))}finally{K(!1)}}}async function tn(e,t){if(!(L||I)){K(!0),X(!0);try{let n=await U(`/api/drafts/${e}/restore`,{method:`POST`,body:JSON.stringify({version:t})}),{sourcePath:r,metadata:i}=n.document;Xt((B?B.some(e=>e.path===r&&e.published):r&&i.draft!==!0)?`post`:r?`unpublished`:`draft`),an(),Z(n),await $(),q(`항목을 복원했습니다.`)}finally{X(!1),K(!1)}}}async function nn(e){if(!L){K(!0);try{if(!await Gt())return;Z(await U(`/api/posts/open`,{method:`POST`,body:JSON.stringify({path:e})})),await $()}finally{K(!1)}}}Ot.addEventListener(`change`,$t),Et.addEventListener(`change`,()=>{Lt.refreshCategories()});for(let e of[`en`,`ko`])w(`about-${e}`).addEventListener(`click`,()=>void nn(e===`ko`?`_pages/ko/about.md`:`_pages/about.md`).catch(Y));w(`add-translation`).addEventListener(`click`,()=>void(async()=>{if(!(!N?.document.sourcePath||L||I)){K(!0);try{if(!await Gt())return;let e=ue(Vt()),t=x(e);Z(await U(`/api/drafts`,{method:`POST`,body:JSON.stringify({document:e})})),Xt(`draft`),await $();let n=t===`ko`?`한국어`:`English`;J(H===`projects`?`${n} 프로젝트 초안을 만들었습니다. 제목과 한 줄 설명을 번역한 뒤 발행하세요.`:`${n} 번역 초안을 만들었습니다. 원문 본문과 이미지를 가져왔습니다. 제목·요약·본문을 번역한 뒤 별도로 발행하세요.`)}finally{K(!1)}D.focus()}})().catch(Y)),w(`search`).addEventListener(`input`,$t);async function rn(e){if(!(I||L)){if(e!==V){K(!0);try{if(!await Gt())return;N=null,P=!1,clearTimeout(R),w(`editor`).hidden=!0,w(`empty`).hidden=!1}finally{K(!1)}}Xt(e),await $(e===`post`)}}for(let e of ot)w(e+`-tab`).addEventListener(`click`,()=>void rn(e).catch(Y));function an(){w(`search`).value=``,Ot.value=`all`}w(`new-post`).addEventListener(`click`,()=>void(async()=>{if(!L){if(H===`blog`&&!k.value)q(`카테고리를 추가한 뒤 새 글을 작성해 주세요.`);else{K(!0);try{if(!await Gt())return;let e=new Date,t=`${e.getFullYear()}-${String(e.getMonth()+1).padStart(2,`0`)}-${String(e.getDate()).padStart(2,`0`)}`,n={collection:H,title:``,description:``,date:t,slug:``,category:H===`blog`?k.value:``,tags:[],body:``,metadata:{lang:Ot.value===`ko`?`ko`:`en`},sourcePath:null,sourceSha:null};Xt(`draft`),Z({id:crypto.randomUUID(),document:n,updated:e.toISOString(),version:0}),Yt(!1)}finally{K(!1)}D.focus()}}})().catch(Y));async function on(e,t=`body`){if(!N||I||L)return;let n=Array.isArray(e)?e:[e];if(n.length>2)throw Error(`한 번에 이미지를 두 장까지 선택해 주세요.`);if(n.some(e=>!/^image\/(png|jpeg|webp|gif)$/.test(e.type)||e.size>5242880))throw Error(`${Ze/1024/1024}MB 이하의 PNG, JPG, WebP, GIF 이미지를 선택해 주세요.`);X(!0),q(`이미지 저장 중…`),N.version===0&&(P=!0);try{await Q();let e=[];for(let t of n){let n=await U(`/api/drafts/${N.id}/media`,{method:`POST`,headers:{"Content-Type":t.type},body:t});e.push({src:n.url,alt:t.name.replace(/[\[\]\\\n]/g,``)})}e.length===2?W.insertImagePair(e):t===`body`?W.insertImage(e[0].src,e[0].alt):G.setImage(t,e[0].src),Kt(),await Q()}finally{Rt.changed(),X(!1)}}w(`attach`).addEventListener(`click`,()=>w(`image-file`).click()),w(`source-attach`).addEventListener(`click`,()=>w(`image-file`).click()),w(`cover-attach`).addEventListener(`click`,()=>w(`cover-image-file`).click()),w(`cover-image-file`).addEventListener(`change`,e=>{let t=e.target;t.files?.[0]&&on(t.files[0],H===`books`?`cover`:H===`about`?`profile.image`:`img`).catch(Y),t.value=``}),w(`image-file`).addEventListener(`change`,e=>{let t=e.target;t.files?.length&&on(Array.from(t.files)).catch(Y),t.value=``}),O.addEventListener(`paste`,e=>{let t=Array.from(e.clipboardData?.files??[]);t.length&&(e.preventDefault(),on(t).catch(Y))}),O.addEventListener(`dragover`,e=>{e.dataTransfer?.types.includes(`Files`)&&e.preventDefault()}),O.addEventListener(`drop`,e=>{e.dataTransfer?.files.length&&(e.preventDefault(),on(Array.from(e.dataTransfer.files)).catch(Y))});var sn=w(`publish-dialog`),cn=w(`delete-dialog`),ln=w(`unpublish-dialog`),un=null;w(`unpublish`).addEventListener(`click`,()=>{!N?.document.sourcePath||I||L||H===`about`||(un=N.id,ln.returnValue=``,ln.showModal())}),ln.addEventListener(`close`,()=>{let e=un;un=null,ln.returnValue===`unpublish`&&e&&N?.id===e&&!I&&(async()=>{X(!0);try{await Q(),P&&await Q(),q(`발행 취소 중…`);let t=await U(`/api/drafts/${e}/unpublish`,{method:`POST`,body:JSON.stringify({version:N.version})});Z(t.draft),It.start(t,t.draft.document.metadata.draft===!0?void 0:it(t.draft.document)),B=null,J(`발행을 취소했습니다. `);let n=document.createElement(`a`);n.href=t.workflowUrl,n.target=`_blank`,n.rel=`noopener noreferrer`,n.textContent=`배포 상태 확인`,w(`notice`).append(n),Xt(`unpublished`),mt()&&T(!1),an(),await $(),q(`발행 취소 완료`)}finally{X(!1)}})().catch(Y)});var dn=null;w(`delete-draft`).addEventListener(`click`,()=>{!N||I||L||(dn=N.id,N.version===0&&!P?(N=null,w(`editor`).hidden=!0,w(`empty`).hidden=!1,T(!1),q(`빈 초안을 닫았습니다.`)):(w(`delete-draft-title`).textContent=D.value||`제목 없는 초안`,cn.returnValue=``,cn.showModal()))}),cn.addEventListener(`close`,()=>{let e=dn;dn=null,cn.returnValue===`trash`&&e&&N?.id===e&&!I&&(async()=>{X(!0);try{await Q(),P&&await Q(),N.version>0&&await U(`/api/drafts/${N.id}`,{method:`DELETE`,body:JSON.stringify({version:N.version})}),N=null,P=!1,clearTimeout(R),w(`editor`).hidden=!0,w(`empty`).hidden=!1,mt()&&T(!1),Xt(`trash`),an(),await $(),q(`휴지통으로 옮겼습니다.`)}finally{X(!1)}})().catch(Y)}),w(`publish`).addEventListener(`click`,()=>{if(H===`projects`&&(!D.reportValidity()||!Ct.reportValidity())||!N||I||L)return;let e=Vt(),t=[e.title.trim()||`제목 없음`,[x(e)===`ko`?`한국어`:`English`,H===`blog`?k.selectedOptions[0]?.textContent:``,e.date].filter(Boolean).join(` · `)];w(`publish-summary`).textContent=t.join(`
`),w(`publish-url`).textContent=e.slug||H===`about`?new URL(it(e),`https://yonayonay.github.io`).href:``;let n=at(e,B),r=w(`publish-issues`);r.replaceChildren();for(let[e,t]of n){let n=document.createElement(`button`);n.type=`button`,n.textContent=t+` →`,n.onclick=()=>{sn.close(`cancel`);let t=w(e);e===`body`&&(Yt(!1),t=W.isSource()?O:w(`rich-body`).querySelector(`[contenteditable="true"]`)??O),t.scrollIntoView?.({block:`center`}),t.focus()},r.append(n)}sn.querySelector(`button[value="publish"]`).disabled=!!n.length,sn.returnValue=``,sn.showModal()}),sn.addEventListener(`close`,()=>{sn.returnValue===`publish`&&N&&!I&&(at(Vt(),B).length||(async()=>{X(!0);try{await Q(),P&&await Q(),q(`발행 중…`);let e=await U(`/api/drafts/${N.id}/publish`,{method:`POST`,body:JSON.stringify({version:N.version})});Z(e.draft),It.start(e,e.draft.document.metadata.draft===!0?void 0:it(e.draft.document)),B=null,J(H===`about`?`소개와 프로필을 발행했습니다. `:`${H===`projects`?`프로젝트를`:$e[H]+`을`} 발행했습니다. `);let t=document.createElement(`a`);t.href=e.workflowUrl,t.target=`_blank`,t.rel=`noopener noreferrer`,t.textContent=`배포 상태 확인`,w(`notice`).append(t),Xt(`post`),mt()&&T(!1),an(),await $(),q(`발행 완료`)}catch(e){throw e instanceof Ft&&e.status===409&&$(!0).catch(()=>{}),e instanceof Ft&&e.message===`더 이상 고정글을 게시할 수 없다.`&&window.alert(ae),e}finally{X(!1)}})().catch(Y))}),w(`logout`).addEventListener(`click`,()=>void(async()=>{if(!L&&Lt.canLogout()){K(!0);try{if(!await Gt())return;await U(`/api/logout`,{method:`POST`}),sessionStorage.removeItem(_t),sessionStorage.removeItem(Ht),It.close(),E&&window.localStorage.removeItem(vt),bt=``,N=null,P=!1,location.reload()}finally{K(!1)}}})().catch(Y));function fn(e=!1){let t=crypto.randomUUID();sessionStorage.setItem(gt,t);let n=new URLSearchParams({editor:`site`,client_state:t});e?(n.set(`resume`,`1`),location.replace(`${E}/auth/login?${n}`)):location.href=`${E}/auth/login?${n}`}async function pn(){let e=w(`login-link`);e.href=`${E}/auth/login`;try{kt=(await U(`/api/session`)).csrf}catch(t){if(E&&t instanceof Ft&&t.status===401&&(sessionStorage.removeItem(_t),window.localStorage.getItem(vt))){window.localStorage.removeItem(vt),fn(!0);return}document.querySelector(`.writer-header`).hidden=!0,w(`login-screen`).hidden=!1;let n=new URLSearchParams(location.search).get(`login`),r=w(`login-message`);n&&(r.textContent=n===`owner-only`?`사이트 소유자 계정으로 로그인해 주세요.`:`로그인을 완료하지 못했습니다. 다시 시도해 주세요.`,history.replaceState(null,``,location.pathname)),t instanceof Ft&&t.status===401||(r.textContent=t instanceof Error?t.message:`서버에 연결할 수 없습니다.`,t instanceof Ft&&t.status===503&&(e.hidden=!0));return}E&&window.localStorage.setItem(vt,`1`);let t=!!sessionStorage.getItem(Ht);if(t&&(w(`workspace`).inert=w(`admin-nav`).inert=!0),w(`workspace`).hidden=!1,w(`admin-nav`).hidden=!1,w(`logout`).hidden=!1,q(`연결됨`),It.resume(),await Promise.all([Lt.load(),$().catch(Y)]),t)try{await Wt()}catch(e){Y(e)}finally{w(`workspace`).inert=w(`admin-nav`).inert=!1}}w(`login-link`).addEventListener(`click`,e=>{E&&(e.preventDefault(),fn())}),pn();