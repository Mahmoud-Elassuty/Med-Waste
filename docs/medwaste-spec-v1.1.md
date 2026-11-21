# **MedWaste — المواصفات التقنية الكاملة** 

v1.0 مبنية على وثيقة المشروع · 2026 نوفمبر · 1.0 نسخة  → v1.1

كل حاجة في الوثيقة موجودة هنا بتفاصيل :)MVP مفيش( **المشروع كله بشكله النهائي** الملف ده بيغطي ،روه0كل قرار مكتوب فيهتقدروا تغي "مقترح" .Scope الترتيب في آخر الملف هو ترتيب بناء، مش تقليل .تنفيذ .14 والقرارات اللي محتاجة موافقتكم مجمعة في القسم 

> **تعديل v1.1:** قاعدة البيانات اتحولت من MongoDB لـ **PostgreSQL على Supabase** مع **Prisma ORM**، والـ Deploy بقى كله على **Vercel**، والـ Storage بقى **Supabase Storage** بدل Cloudinary، والـ Cron Jobs بقت **Vercel Cron** بدل node-cron. باقي القرارات زي ما هي. التفاصيل في **الملحق 15** في آخر الملف.

|||**1**<br>**.القرارات التقنية**|
|---|---|---|
||الموضوع|القرار|
|Frontend||React + Vite + Tailwind + React Router + TanStack<br>Query + React Hook Form + Zod|
|Backend||Node.js + Express + Prisma ORM|
|DB||PostgreSQL على Supabase (الخطة المجانية للديمو)|
|ORM||Prisma + Prisma Migrate (بدل Mongoose)، وـ Connection Pooler بتاع Supabase في الـ Runtime|
|Auth||JWT: Access Token 15دقيقة+ Refresh Token 7أيام<br>فيhttpOnly Cookie،<br> كلمات السرbcrypt|
|Roles||customer/<br>driver/<br>admin<br> عن طريقMiddleware|
|Validation||Zod<br> على الـBackendوالـFrontend )<br> نفس الـ<br>Schemasفيpackageمشترك(|
||الدفع|Paymob )<br> مقترح، ألنStripe<br> مش متاح لتجار مصريين<br> على حد علمي(،Sandbox<br> في الديمو|
|PDF||PDFKit )<br> أخف منPuppeteer(|
|QR||مكتبة<br>qrcode<br>)<br>(توليد ، و<br>html5-qrcode<br> أو<br>`@`<br>zxing/browser<br>(قراءة بكاميرا الموبايل عند<br>)السائق|
||الصور وملفات الـ PDF|Supabase Storage (Buckets: product-images / proof-photos / manifests)|
|Jobs||Vercel Cron يستدعي Endpoint محمي بـ CRON_SECRET (بدل node-cron)، Job يومي واحد، التفاصيل في 15.3|
||اإلشعارات|In-app + Polling<br> كل30<br> ثانية)بدونWebSocket(|
||اإليميل|ResendأوNodemailer:<br> تأكيد الحساب ،Reset<br>Password،Contact|
|AI Assistant||Claude API<br> من الـBackendفقط)الـKeyفيenv،<br> مش في الـFrontend(|
|Security||helmet،corsبـOriginمحدد ،express-rate-limit،|



||الموضوع|القرار|
|---|---|---|
|||Prisma (Parameterized Queries) + Supabase RLS مفعّلة على كل الجداول من غير Policies|
|Deploy||Frontend وBackend مشروعين منفصلين على Vercel، وDB والـ Storage على Supabase|
|Fonts / Icons||Fraunces + Manrope + IBM Plex Mono )Google<br>Fonts(،Font Awesome 7 FreeبنمطSolidفقط|



**وتقسيم الفريق Repo هيكل الـ .2** 

Monorepo واحد: 

- medwaste/ ├─ client/            # React app 

- │└─ src/ 

- │ ├─ components/ui/      # Button, Input, Chip, Card, Modal, Drawer, Toast... │ ├─ components/domain/  # PackageCard, PickupCard, ManifestCard, ProductCard... │ ├─ layouts/            # PublicLayout, CustomerLayout, DriverLayout, AdminLayout │ ├─ pages/{public,customer,driver,admin}/ │ ├─ hooks/  lib/  routes/  styles/ ├─ server/ │└─ src/ │ ├─ prisma/  routes/  controllers/  services/  middleware/  jobs/  utils/  seed/  api/ ├─ shared/            # Zod schemas + constants (statuses, wasteTypes, roles) └─ docs/              # `الملف ده` + `الوثيقة` 

- **Tailwind tokens** )من الوثيقة(: <mark>ink</mark> , <mark>teal</mark> , <mark>mist</mark> , <mark>slate</mark> , <mark>signal</mark> , <mark>white-50</mark> ، لت **ا** وألوان الح <mark>statusscheduled</mark> ... <mark>status-cancelled</mark> ، وألوان النفايات <mark>waste-infectious</mark> ... <mark>waste-general</mark> . األلوان بالـ Hex كلها وتتحط في )18.3 قسم( موجودة في الوثيقة <mark>tailwind.conf</mark> i <mark>g.js</mark> بنفس األسماء. 

         - **:للجزء بتاعه Backend + Frontend ، كل واحد يمتلك )Vertical Slices( أعضاء 6 تقسيم** 

   1. **Core & Auth:** Users ، Auth ، Facilities ، Registration ، Layouts والـ Routing والـ Guards ، Navbar لته الثالثة **ا** بح. 

   2. **Packages & Payments:** Packages ، Subscriptions ، Invoices ، Payments )Paymob( ،صفحات Packages / Billing / Checkout لشتراك **ا** . 

   3. **Pickups & Scheduling:** Pickup lifecycle ، الجدولة، الـ Cron Jobs ، Request Pickup ، Customer Pickups ، Admin Pickups. 

   4. **Driver & Manifest:** Driver Dashboard )Mobile-first( ، Scan QR ، Manifest PDF ، Verify Manifest، Reports. 

   5. **Shop:** Products ، Cart ، Checkout ، Orders ، Stock ، Admin Shop. 

   6. **Public & Content & AI:** Home )بالـ Hero والـ Stacked Cards( ، Waste Guide ، About ، Contact + Inquiries ، Notifications ، AI Assistant ،الـ Design System )مكتبة الـ <mark>components/ui</mark> (. 

      - قبلها الكل .ألن الباقي معتمد عليها )أسبوع واحد كحد أقصى( أول حاجة <mark>components/ui</mark> م<sup>0</sup> يسل 6 العضو .مؤقتة Components يشتغل بـ 

**)Business Rules( قواعد األعمال .3 )من التصميم، تتأكد قبل التسليم Placeholders األرقام( الباقات 3.1** 

|الباقة|Pickups/أسبوع|/<br> كجم مشمول شهر|(<br>/السعر شهرEGP<br>)|
|---|---|---|---|
|Basic|1|40|1,450|
|Standard|2|100|2,800|
|Premium|3|250|5,200|
|Custom|حسب **ا**لتفاق|حسب **ا**لتفاق|(<br> زرار تواصل مفيشCheckout<br>)|



.يعدلها األدمن Package في كل Fields يتحددوا كـ Extra Pickup وسعر الـ )لكل كجم زيادة( Overage سعر الـ .Overage = 25 EGP/kg ، Extra Pickup = 350 EGP :قيم مبدئية للديمو 

**الشتراك والتجديد 3.2** 

.الدفع الناجح Webhook عند وصول <mark>active</mark> ثم يتحول <mark>pending_payment</mark> :لشتراك الجديد **ا** • . <mark>)currentPeriodStart</mark> / <mark>currentPeriodEnd</mark> ( الفترة شهر ميالدي من تاريخ التفعيل • Invoice أيام يتولد له 3 بعد أقل من <mark>currentPeriodEnd</mark> أي اشتراك .02:00 يومي Cron **:التجديد** • .الدفع الناجح يمدد الفترة .إشعار للعميل بلينك دفع + الشهر الجاي جديدة Pickups مفيش( <mark>suspended</mark> :أيام سماح 3 بعد <mark>.past_due</mark> :لو الفترة خلصت من غير دفع • .)ا بعد الفترة بتتلغيaالمتولدة مسبق Pickups بتتولد، والـ .)أبسط وأأمن( كل شهر Invoice التجديد التلقائي بكارت محفوظ مش في النسخة دي، العميل بيدفع • .اaتغيير الباقةبيسري من الفترة الجاية، واألدمن يقدر يغيره فور : • 

> ملاحظة v1.1: الـ Cron اليومي بيشتغل عن طريق Vercel Cron، شوف 15.3.

**Overage الحساب والـ 3.3** .Subscription في الـ Collected: <mark>usedKg += totalKg</mark> عند • الشهر الجاي بسعر الـ Invoice يتضاف كسطر في <mark>overageKg</mark> الفرق <mark>:usedKg > includedKg</mark> لو • .Pickup ، ويتسجل على الـOverage .الكمية الفعلية هي اللي بتتحسب، مش المتوقعة • 

- <mark>usedKg</mark> ر مع كل فترة جديدة0بيتصف. 

**Request Extra الـ 3.4** من نوع Pickup :في األسبوع، أو طلب في يوم مش في جدوله Pickups ص عدد الـ<sup>0</sup> لو العميل خل • . <mark>extra</mark> ويظهر عند األدمن <mark>Scheduled</mark> ، وبعد الدفع يتحول <mark>extraPickupPrice</mark> بسعر )Paymob( **مقدم;ا** بيتدفع • .لإلسناد األسبوعية، لكن الكجم بيتحسب من الرصيد الشهري زي Pickups مبيتحسبش من رصيد الـ Extra الـ • .Pickup أي 

### **)Hybrid( الجدولة 3.5** 

<mark>evening</mark> أو <mark>morning</mark> )9-13( :وفترة )بالظبط <mark>pickupsPerWeek</mark> = عددها( العميل بيختار أيام مفضلة 1. <mark>.proposed</mark> :الحالة .)14-18( .والعميل بياخد إشعار <mark>conf</mark> i <mark>rmed</mark> :بعد التأكيد .األدمن يراجع، ويقدر يعدل األيام أو يأكد 2. قيمة قابلة للتعديل من( 8 <mark>×</mark> <mark>`عدد سائقين المنطقة`</mark> = وفترة، حد أقصى )zone( لكل منطقة **:السعة** 3. .ه لو الجدول المقترح بيعدي السعة0صفحة األدمن بتنب .)Settings 4. **Cron** لكل :)20:00 الخميس( **أسبوعي** Subscription <mark>active وconf</mark> i <mark>rmed</mark> ،يتولد Pickups األسبوع الجاي )نوع <mark>scheduled</mark> ،حالة <mark>Scheduled</mark> (. بعد كده الطلب يروح .على األقل **ساعة 24** قبل Pickup العميل يقدر يلغي أو يطلب إعادة جدولة 5. .لألدمن <mark>.statusHistory</mark> ويتسجل في Pickup األدمن يقدر يغير تاريخ أي 6. 

> ملاحظة v1.1: توليد Pickups الأسبوع الجاي بيتنفذ جوه الـ Job اليومي يوم الخميس، شوف 15.3.

**الت الفشل ح 3.6** 

- سبب، الحالة + "Customer unavailable" يختار <mark>Arrived</mark> السائق في حالة **:العميل مش موجود** • .من الرصيد Pickup إعادة جدولة بدون رسوم، أو احتساب :األدمن يقرر . <mark>Missed</mark> 

- يتفضى، وإشعار <mark>driver</mark> بعد ما <mark>Scheduled</mark> ع الحالة لـ0الرفض يرج **:السائق يرفض أو يتأخر** • 

- .عند األدمن "Delayed" يظهر في قائمة <mark>Arrived</mark> من غير )دقيقة 60+( ى ميعاده0عد Pickup أي .لألدمن .)3.3( اaالسائق يسجل الكمية الفعلية لكل نوع، والحساب بيتعدل تلقائي **:الكمية الفعلية مختلفة** • .، والعميل بيشوف تنبيه واضحExtra )3.4( أو Overage )3.3( **:الباقة خلصت رصيدها** • .Invoice ، ورسالة تقوده لدفع الـRequest Pickup ال يمكن **:Suspended اشتراك** • 

## **الت النتق جدول :Pickup دورة الـ .4** 

<mark>Scheduled → Assigned → Accepted → OnTheWay → Arrived → Collected → Delivered →</mark> :لت **ا** الح <mark>.Rescheduled</mark> و <mark>Missed</mark> و <mark>Cancelled</mark> :، وبرا الخط <mark>Completed</mark> 

|من|إلى|مين|/أثر جانبي<br>شرط|
|---|---|---|---|
|Scheduled|Assigned|Admin|.<br> اختيار سائق إشعار للسائق|
|Assigned|Accepted|Driver|—|
|Assigned /<br>Accepted|Scheduled|Driver )رفض(<br>أوAdmin<br>)<br> إعادة إسناد(|ي0يفض<br>driver<br> ، يتطلب سبب|
|Accepted|OnTheWay|Driver|زرارStart Trip<br>"<br>"<br>.إشعار للعميل السائق في الطريق|
|OnTheWay|Arrived|Driver|يسجل<br>arrivedAt|
|Arrived|Collected|Driver|**Scan QR**+ .)<br>+(<br> صورة اختيارية<br>كميات فعلية لكل نوع<br>ث0يحد<br>usedKg.<br>"إشعار تم **ا**لستالم"|
|Arrived|Missed|Driver|سبب إجباري|
|Collected|Delivered|Driver|**Scan QR**<br> في مكان المعالجة|



|من|إلى|مين|/أثر جانبي<br>شرط|
|---|---|---|---|
|Delivered|Completed|Systemتلقائي|د<sup>0</sup>يولManifest<br>"<br>+إشعارManifest<br>"<br> جاهز|
|Scheduled /<br>Assigned /<br>Accepted|Cancelled|Adminأو<br>Customer )≥24<br>ساعة(|.سبب لو<br>extra<br> مدفوع يتعملRefund<br> يدوي من األدمن|
|Missed /<br>Scheduled /<br>Assigned|Rescheduled|Admin|.<br> تاريخ جديد وسبب ترجع<br>Scheduled<br>،بتاريخ جديد<br>و<br>Rescheduled<br> بتتسجل في<br>statusHistory<br> وفي<br> إشعار العميل|
||||**:**<br> **قواعد تنفيذ**|



بتفحص <mark>transitionPickup(pickupId, toStatus, actor, payload)</mark> واحدة Service لنتقال بيتم في **ا** • .409 الجدول فوق وبترفض أي انتقال غير مسموح بـ .)9 القسم( ويبعت اإلشعار المناسب <mark>statusHistory</mark> كل انتقال يضيف سطر في • .د لهmسنnده وإن السائق هو الم Pickup المقروء يخص الـ <mark>qrToken</mark> بيتحقق إن Scan الـ • <mark>.shared/constants</mark> من Dashboards3 واأللوان في الـ Statuses نفس الـ • 

> ملاحظة v1.1: الحقول تحت مكتوبة بصيغة منطقية. التحويل لجداول Postgres (UUID, FK, Enums, جداول فرعية بدل الـ Embedded) في **15.1**.

**Database Schema الـ .5** .Required يعني * :الحقول مكتوبة بصيغة مختصرة . <mark>updatedAt</mark> و <mark>createdAt</mark> فيها Collection كل **User** name*, email* (unique, lowercase), passwordHash*, phone, role* (customer|driver|admin), facility (ref Facility, `للعميل فقط` ), isActive (default true), emailVerified, driver: { vehiclePlate, zones[] }   // `للسائق فقط` **Facility** 

name*, type* (clinic|hospital|lab|other), owner* (ref User), address: { line*, city*, zone*, lat, lng }, contactPerson*: { name, phone, email }, licenseNo ( `اختياري` ) 

#### **Package** 

code* (basic|standard|premium|custom), name*, pickupsPerWeek*, includedKgPerMonth*, priceMonthly*, overagePricePerKg*, extraPickupPrice*, description, features[], isPopular, isActive, sortOrder **Subscription** 

facility*, package*, status* (pending_payment|active|past_due|suspended|cancelled), currentPeriodStart, currentPeriodEnd, usedKg (default 0), schedule: { preferredDays[0-6]*, preferredSlot* (morning|evening), status (proposed|confirmed), confirmedDays[], confirmedBy, confirmedAt }, notes 

#### **Pickup** 

code* (PK-2026-0001, unique), facility*, subscription (ref `،` null `لو` extra), type* (scheduled|extra), status*, scheduledDate*, slot* (morning|evening), driver (ref User), expectedWasteTypes[], notes, actualItems: [{ wasteType, kg }], totalKg, qrToken* (random 24+ chars, unique), proofPhotoUrl, failureReason, treatmentSite, overageKg, overageAmount, timestamps: { assignedAt, acceptedAt, startedAt, arrivedAt, collectedAt, deliveredAt, completedAt }, statusHistory: [{ status, by, at, note }], payment (ref Payment, `للـ` extra) Indexes: <mark>{facility, scheduledDate}</mark> ، <mark>{driver, scheduledDate}</mark> ، <mark>{status, scheduledDate}</mark> ، <mark>qrToken</mark> . 

#### **Manifest** 

number* (MW-2026-0041, unique), pickup* (unique), facility*, driver*, items: [{ wasteType, kg }], totalKg, collectedAt, deliveredAt, treatmentSite, verifyToken* (random `، هو اللي في الـ` QR `والـ` URL) `،` pdfUrl, checksum (SHA-256 `للـ` PDF) 

#### **Product** 

sku* (unique), name*, slug*, category* (containers|bags|safety|labels|cleaning|tools), wasteTypes[] ( `األنواع اللي بيخدمها` ) `،` price*, stock*, images[], description, specs, isActive 

#### **Order** 

code* (OR-2026-0001), user*, facility*, items*: [{ product, name, price, qty }]  // Snapshot `لالسم والسعر وقت الشراء` total*, status* (pending_payment|paid|preparing|out_for_delivery|delivered|cancelled), shippingAddress*, payment (ref Payment), statusHistory[] **Invoice** 

number*, facility*, subscription, periodStart, periodEnd, lines*: [{ label, qty, unitPrice, amount }]  // `اشتراك` + Overage + ... total*, status* (open|paid|void), payment (ref Payment), dueDate **Payment** 

user*, kind* (subscription|invoice|extra_pickup|order), refId* (id `الكيان المرتبط` ) `،` amount*, currency (EGP), provider (paymob), providerOrderId (unique), providerTxnId, status* (pending|paid|failed|refunded), webhookRaw **Notification:** <mark>user*, type*, title*, body, link, readAt</mark> 

**Inquiry:** <mark>name*, facility, email*, message*, status (new|handled), handledBy</mark> 

**WasteType:** <mark>key* (infectious|sharps|pathological|pharmaceutical|chemical|general), name*, color*, containerColor*, risk* (high|medium|low), description, handling, illustration, suggestedProducts[]</mark> )األدمن بيعدل المحتوى منها( 

**Settings )Document واحد(:** <mark>slotCapacityPerDriver</mark> , <mark>treatmentSites[]</mark> , <mark>zones[]</mark> , <mark>contact info</mark> , <mark>supportHours</mark> . 

وال DB يعيد حساب األسعار من الـ Server الـ( Checkout ويتبعت كامل عند <mark>localStorage</mark> يتخزن في **:Cart الـ** .)يثق في أسعار العميل 

**API )REST( الـ .6** 

Endpoints كل الـ .} <mark>error: { code, message, felds? }</mark> i { أو } <mark>data</mark> { اaالرد دايم <mark>.api/v1</mark> / تحت Endpoints كل الـ فحص الملكية في كل( مايشوفش غير بيانات منشأته Customer ، والـAccess Token محتاجة )Public ما عدا( .)Controller 

### **Auth وProfile** 

|Method|Path|الوصف|
|---|---|---|
|POST|/auth/register|تسجيلCustomer + Facility|
|POST|/auth/login|)<br>(دخول كل األدوار|
|POST|/auth/refresh|تجديد الـAccess Token|
|POST|/auth/logout||
|POST|/auth/forgot-password, /auth/reset-<br>password||
|GET/PATCH|/me|بيانات المستخدم|
|GET/PATCH|/me/facility|Facility Settings|



### **Public )من غير تسجيل(** 

|Method|Path|
|---|---|
|GET|/packages|
|GET|/products, /products/:slug )فلترcategory / wasteType /بحث(|
|GET|/waste-types, /waste-types/:key|
|POST|/contact|
|GET|/manifests/verify/:verifyToken|
|POST|/ai/chat )Rate-limited،<br> الزائر والعميل(|



### **Customer** 

|Method|Path|الوصف|
|---|---|---|
|POST|/subscriptions|+<br> ع0يرج<br>يبدأاشتراكPayment URL|
|GET|/subscriptions/current|(<br> الباقة والرصيدusedKg،Pickups|
|||)المتبقية|
|PATCH|/subscriptions/current/schedule|اقتراح األيام والفترة|



|Method|Path|الوصف|
|---|---|---|
|POST|/subscriptions/current/change-package||
|GET|/pickups?scope=upcoming or history||
|GET|/pickups/:id|+تفاصيلTimeline + QR|
|POST|/pickups/extra|Request Pickup )Extra( + Payment<br>URL|
|POST|/pickups/:id/cancel, /pickups/:id/reschedule-<br>request|شرط24<br> ساعة|
|GET|/manifests, /manifests/:id/pdf||
|GET|/invoices, /invoices/:id, POST /invoices/:id/pay||
|GET|/reports/monthly?month=2026-11,<br>/reports/monthly/pdf||
|POST|/orders )Checkout(|+ Payment URL|
|GET|/orders, /orders/:id||
|GET|/notifications, PATCH /notifications/:id/read,<br>POST /notifications/read-all||
|GET|/dashboard/customer|+<br> الكروت األربعةQuick Actions|



### **Driver** 

|Method|Path|الوصف|
|---|---|---|
|GET|/driver/pickups?date=today|مرتبة حسب األقرب|
|GET|/driver/pickups/:id||
|POST|/driver/pickups/:id/accept, /reject )سبب(, /start,<br>/arrive||
|POST|/driver/pickups/:id/collect|body: qrToken, items[{wasteType,<br>kg}], photo?|
|POST|/driver/pickups/:id/deliver|body: qrToken, treatmentSite|
|POST|/driver/pickups/:id/miss|body: reason|
|GET|/driver/history||



### **Admin** 

|Method|Path|
|---|---|
|GET|/admin/overview )كروت+ Insights(|
|CRUD|/admin/customers )<br>/<br>+إيقاف تفعيل<br>قراءة(|
|CRUD|/admin/packages|
|GET/PATCH|/admin/subscriptions, POST /admin/subscriptions/:id/confirm-schedule|
|GET|/admin/pickups )فالتر: status, date, driver, delayed(|
|POST|/admin/pickups/:id/assign, /reassign, /reschedule, /cancel|
|CRUD|/admin/drivers + GET /admin/drivers/:id/load|
|CRUD|/admin/products, PATCH /admin/products/:id/stock|
|GET/PATCH|/admin/orders, /admin/orders/:id/status|
|GET|/admin/payments, /admin/invoices|
|GET|/admin/reports )<br> إيرادات، كميات حسب النوع ،Pickups<br> حسب الفترة(|
|CRUD|/admin/waste-types|
|GET/PATCH|/admin/inquiries|
|GET/PATCH|/admin/settings|



### **Webhooks** 

<mark>POST /webhooks/paymob</mark> : بيتحقق من HMAC ، ويتعامل بـ Idempotency )نفس <mark>providerTxnId</mark> مايتنفذش مرتين(. 

**Verify والـ QR والـ Manifest الـ .7** بيظهر للعميل في صفحة .)نص عشوائي طويل، مش رقم تسلسلي( <mark>qrToken</mark> قيمته **:Pickup على الـ QR الـ** Token يتأكد إن الـ Server ، والـDelivered وعند Collected عند Scan السائق بيعمل .Label وبيتطبع كـ Pickup الـ .والسائق المسند له Pickup يطابق الـ :)Completed عند <mark>transitionPickup</mark> داخل( **Manifest توليد الـ** <mark>UPDATE ... RETURNING</mark> + بـ Postgres ذري في Counter( <mark>MW-{YYYY}-{counter}</mark> رقم تسلسلي 1. .) <mark>value = value + 1</mark> (الملحق 15.1) .عشوائي <mark>verifyToken</mark> توليد 2. ، التاريخ، العميل، السائق، جدول أنواع )Mono( الشعار، رقم المانيفست :PDFKit بـ PDF توليد الـ 3. يشير لـ( QR لستالم والتسليم، مكان المعالجة، والـ **ا** وكميات النفايات، وقت . <mark>)verify/{verifyToken}/</mark> . <mark>checksum</mark> و <mark>pdfUrl</mark> ، وحفظPDF رفع الـ 4. 

.للعميل "جاهز Manifest" إشعار 5. 

، التاريخ، اسم المنشأة، أنواع وكمياتVerified رقم المانيفست، حالة :بتعرض **:)عامة( Verify صفحة** .العنوان، التليفون، اسم السائق بالكامل **:مش بتعرض** .لستالم والتسليم، واسم الشركة **ا** النفايات، وقت .Rate Limit عادي، وعليه 404 ع0غلط يرج Token 

،Pickups إجمالي :للمنشأة في الشهر Completed بحالة <mark>Pickup</mark> على Aggregation **:التقارير الشهرية** بيتحول Aggregation نفس الـ .Manifests ، وجدول )نسبة التغيير( الكمية حسب النوع، مقارنة بالشهر السابق .د التقرير ويبعت إشعار<sup>0</sup> أول كل شهر يول PDF. Cron لـ 

> ملاحظة v1.1: التقرير الشهري بيتولد جوه الـ Job اليومي أول كل شهر، وبيتحسب بـ GROUP BY في Postgres، شوف 15.3.



: <mark>)Payment.kind</mark> ( ، بغض النظر عن النوعFlow كل الدفع بيعدي بنفس الـ .)Invoice / Extra Pickup / Order / اشتراك( يطلب Client الـ 1. .DB ويحسب المبلغ من الـ <mark>pending</mark> بحالة <mark>Payment</mark> ينشئ Server الـ 2. للـ Iframe ع رابط الـ0، ويرجPayment Key ثم Register Order ثم Paymob: Auth Token ينده Server الـ 3. .Client .Webhook يبعت Paymob ،العميل يدفع 4. لشتراك، تعليم الـ **ا** تفعيل <mark>:kind</mark> ، وينفذ األثر حسب <mark>Payment</mark> ث0، يحدHMAC يتحقق من الـ Server الـ 5. .Stock وخصم الـ paid إلى Order ، أو تحويل الـScheduled إلى Extra مدفوع، تحويل الـ Invoice .Query String وال تثق في الـ Payment على حالة الـ Polling بتعمل )Return URL( صفحة الرجوع 6. .م لألدمن للمراجعة<sup>0</sup> بيتعل Order لو الكمية مش كفاية، الـ .Transaction داخل <mark>paid</mark> الخصم بيتم عند **:Stock الـ** .Cart ومينفعش يتضاف للـ Out of stock يظهر <mark>stock = 0</mark> المنتج 

||**إات**|**.اإلشعار**|
|---|---|---|
|الحدث||يوصل لـ|
|ل0اشتراك اتفع|Customer||
|ل0الجدول اتأكدأو اتعد|Customer||
|Pickupاتسند|Driver||
|تغيير في جدول السائق|Driver||
|(<br> السائق في الطريقOnTheWay<br>)|Customer||
|(<br> تم **ا**لستالمCollected<br>)|Customer||
|Manifestجاهز|Customer||
|/<br> ر0ميعاد اتغيPickup<br>/<br> اتلغىMissed|Customer||
|Invoice<br>/<br>/اشتراك<br>متأخر<br>جديدSuspended|Customer||
|تحديث حالةOrder|Customer||



## **9** 

||الحدث|يوصل لـ|
|---|---|---|
|Pickup<br>/متأخر<br>اترفض||Admin|
||رسالةContact<br>/<br> جديدةOrder<br>/<br> جديدStock<br> قليل|Admin|



.View all + 5 يعرض آخر Bell الـ . <mark>GET /notif</mark> i <mark>cations?unread=1</mark> ثانية على 30 كل Polling بيعمل Client الـ 

**AI Assistant الـ .10** الـ( Claude API هو اللي ينده Server ، والـ} <mark>?messages[], context</mark> { بـ Endpoint: <mark>POST /ai/chat</mark> الـ • .)env في Key توعية بأنواع النفايات والحاوية المناسبة والتعامل0بيتكو( دور المساعد :ن من System Prompt الـ • **التنبيه الثابت** )،النوع، اللون، التعامل، المنتجات المقترحة( **كامل WasteType جدول** )،اآلمن باقته والرصيد المتبقي عشان :، وللعميل المسجل )معلومات توعوية مش بديل للمرجع الرسمي( ."؟Pickup باقي كام" يجاوب DB يتأكد منها في الـ Server ، والـ <mark>product_skus</mark> ع في آخر الرد قائمة0التوصية بمنتجالموديل يرج : • .)مفيش أسعار بتيجي من الموديل( Add to cart بزرار Product Cards عها كـ0ويرج ،أو مستخدم، حد أقصى لطول الرسالة والمحادثة ) IP / دقايق 10 / رسالة 20aمثال( Rate Limit :الحماية • .وعدم إرسال أي بيانات عمالء تانيين .Closed / Open / Typing :لت **ا** الح • 

**Admin Insights** )Rule-based ،من Aggregations مش من AI(: أعلى عميل Sharps ، أكتر يوم فيه تأخير، زيادة Infectious عن الشهر اللي فات. **Smart Recommendations** قواعد بسيطة **:للعميل** )<sup>a</sup> مثال Sharps فوق حد لينك + معين في الشهر⇒ اقتراح تجديد الحاويات Shop(. 

**Frontend الـ .11** 

|||**الـRoutes**<br> **والحماية**|
|---|---|---|
|المسار|الصفحة|الحماية|
|/|Home|Public|
|/packages, /shop, /shop/:slug, /waste-guide, /waste-<br>guide/:key, /about, /contact||Public|
|/login, /register, /verify/:token, /terms, /privacy, /medical-<br>waste-policy||Public|
|/app/dashboard, /app/package, /app/pickups,<br>/app/pickups/new, /app/pickups/:id, /app/cart,<br>/app/checkout, /app/orders, /app/billing, /app/reports,<br>/app/notifications, /app/settings||customer|
|/driver, /driver/pickups/:id, /driver/history, /driver/profile||driver|



|المسار|الصفحة||الحماية|
|---|---|---|---|
|/admin/* )overview, customers, packages, pickups, drivers,<br>ti||admin||
|shop, payments, reports, waste-guide, inquiries, settings(||||



.عام Navbar بدون Admin والـ Driver الـ0، ولو الدور غلط يرج .ع للصفحة المناسبة Guard له Layout كل 

**Navbar الـ** والـ Cart الـ .80px Scroll بعد Solidو Hero شفاف فوق الـ .12 زي الوثيقة )موبايل / عميل / زائر( لت **ا** ثالث ح .أيقونات وتفضل ظاهرة على الموبايل Notifications 

**<mark>components/ui</mark> المكتبة المشتركة** 

Button )Primary / Secondary / Outline / Ghost / Glass + Loading( ، Input / Select / Date ، Chip / Badge )Status / Waste / Risk( ، Card ، Stepper ، Table ، Modal ، Drawer ، Toast ، EmptyState ، Skeleton. لتها **ا** كلها بح ، وبتتبني بـ18.8 من الوثيقة Storybook أو صفحة <mark>/styleguide</mark> داخلية. 

**نقاط تنفيذ خاصة** 

- **Stacked Cards في Home:** <mark>position: sticky</mark> + <mark>transform/opacity</mark> ،الـ Index النشط من نسبة الـ Scroll ،وأزرار Previous/Next ، وقائمة عادية مع Reduced Motion. 

- **Hero:** فيديو Loop  بدون صوت، وPoster Image  بديل، وStill تلقائي مع Reduced Motion. 

- • **Scan QR:** <mark>getUserMedia</mark> يحتاج HTTPS ، ونوفر إدخال كود يدوي كبديل لو الكاميرا فشلت. • **Driver Dashboard:** Mobile-first ، 48 أزرارpx+ ،وزرار "Open in Google Maps" بلينك <mark>https://www.google.com/maps/dir/?api=1&destination=lat,lng</mark> . 

- **Accessibility:** 4.5:1 تباين، Focus Ring ، وال معلومة باللون وحده )Chip بنص أو أيقونة(. 

   - .عشان اإلضافة العربية بعدين ) <mark>i18n</mark> ( اللغة إنجليزي، ومفاتيح النصوص في ملف واحد • 

**للديمو Seed Data الـ .12** 

#### <mark>npm run seed</mark> بيعمل: 

- Admin عمالء3  )،سائقينمناطق مختلفة( 3 ،واحد )Basic / Standard / Premium( بمنشآت خيالية صريحة. .مرخصة Placeholder منتج بصور 18-12الست بمحتواها، و WasteTypes الباقات األربع، الـ • 

- • Pickups **كل** في **Status** )عشان كل الشاشات تتعرض( ،ومعاهم Manifests ،جاهزة، وفاتورة مفتوحة وطلب Shop في كل حالة. 

   - .بيانات شهرين سابقين للتقارير والمقارنة • 

   - .ل اإليميالت الحقيقية<sup>0</sup> يعط <mark>DEMO_MODE</mark> بباسوردات معروفة، ومتغير Demo مستخدمين • 

**)كله مطلوب، الترتيب للبناء مش للتقليل( ترتيب التنفيذ .13** 

|الخطوة<br>0|المحتوى<br>Repo،CIبسيط ،env،Tailwind Tokens،|تعتمد على<br>—|
|---|---|---|



|الخطوة|المحتوى|تعتمد على|
|---|---|---|
||shared/constants ،<br>components/ui األساسية<br>+ مشروع Supabase + Prisma schema/migrations + مشروعين Vercel||
|1|Auth + Roles + Facilities + Layouts + Navbar + Guards|0|
|2|Packages + Subscriptions + Paymob )Sandbox( +<br>Invoices|1|
|3|Pickups +<br>transitionPickup+<br>+الـ<br>الجدولةCron Jobs<br>+ Admin Pickups/Drivers|2|
|4|Driver Dashboard + Scan QR +<br>+<br> ح **ا**لت<br>الكمية الفعلية<br>الفشل|3|
|5|Manifest PDF + Verify +<br> التقارير الشهرية|4|
|6|Shop: Products + Cart + Checkout + Orders + Stock +<br>Admin Shop|1<br>(الدفع من2<br>)|
|7|Homeكاملة+ Waste Guide + About + Contact +<br>Inquiries +<br> الصفحات القانونية|0<br>)<br>(تقدر تتوازى من البداية|
|8|Notifications + Customer Dashboard + Admin<br>Overview/Insights|3-6|
|9|AI Assistant|6و7|
|10<br>←<br>أ   د سائق<br><br>←<br> العميل<br>يتولد|Seed +<br> اختبار قصة الديمو كاملة+ Responsive +<br>Accessibility + Deploy<br><br>←<br>األدمن يؤكد الجدول ويسن<br>ل ويشترك ويدفع0عميل يسج<br>Acc<br>←<br>+<br> كمية<br>عند **ا**لستالمScan<br>←<br> عند التسليمManifest<br>الـAI<br> ويشتريSupplies<br>.|الكل<br>**:**<br> **قصة الديمو لالختبار النهائي**<br> <br>0<br> السائقept/Start/Arrived ← Scan<br> له ويعمل0ينزVerify<br> بالـQR<br>←يسأل|



Overage ، Webhook ، حساب الـ )Unit Tests( كامل <mark>transitionPickup</mark> جدول **:اختبارات الزم تتكتب** .، وتدفق الدفع )عميل مايشوفش منشأة غيره( ، فحص الملكيةIdempotency 

**قرارات محتاجة موافقتكم .14** .Stripe وال )المقترح( Paymob **:بوابة الدفع** 1. .)Placeholders المكتوبة هنا( Extra Pickup ، والـOverage سعر الباقات، الـ **:األسعار النهائية** 2. .وال تجديد تلقائي بكارت محفوظ )المقترح( شهري يدوي Invoice **:التجديد** 3. مناسبة؟ Suspended أيام قبل 3 **:فترة السماح** 4. لكل سائق في الفترة مناسبة؟ Pickups 8 **:سعة الجدولة** 5. قائمة ثابتة من األدمن وال حقل حر؟ **:)treatmentSite( مكان المعالجة** 6. ا؟aهل بيانات العرضلسم جزئي **ا** مقبولة، وال نخفي )لسم **ا** المنشأة ب( **:العامة Verify الـ** 7. ، ألوان الحاويات المراجعة مع اللوائح، وأسماءSVG الصور والفيديو، شعار **:المحتوى الحقيقي** 8. .الفريق الستة .)فحص الدومين والسجل التجاري( **السم و Tagline الـ** 9. 

.النهائي Deadline والـ )2 القسم( **التقسيم على األعضاء الستة** .10 

**قرارات إضافية بعد التحويل لـ Supabase + Vercel**

11. **التشغيل التجاري:** Vercel Hobby للاستخدام الشخصي غير التجاري بس، فلو المشروع هيشتغل مع عملاء حقيقيين لازم Vercel Pro (حوالي 20$ للمستخدم/شهر) و Supabase Pro (حوالي 25$/شهر). للديمو والتخرج الخطط المجانية كفاية.
12. **Supabase Free بتتوقف (Pause) بعد 7 أيام من غير استخدام:** قبل أي عرض افتح الموقع مرة، أو اتأكد إن الـ Cron اليومي شغال.
13. **الـ Job اليومي الواحد:** موافقين إن توليد Pickups الخميس والتقرير الشهري يتنفذوا جوه الـ Job اليومي بدل Jobs منفصلة؟ التوقيت على Hobby بيتأخر لحد ساعة.
14. **الـ Rewrite من الـ Client للـ Server:** موافقين على الحل ده لتفادي مشاكل الـ CORS والـ Cookies بين دومينين؟ (15.3)


## **15. ملحق v1.1: Supabase (PostgreSQL) + Vercel**

الملحق ده بيشرح اللي اتغيّر عن v1.0 تنفيذيًا. أي تعارض بينه وبين باقي الملف، الملحق هو الأصح.

### **15.1 تحويل الـ Schema من MongoDB لـ PostgreSQL (Prisma)**

الحقول والـ Collections في القسم 5 هي نفسها، بس بتتكتب كجداول بالقواعد دي:

| في Mongo | في Postgres / Prisma |
|---|---|
| `_id` | `id String @id @default(uuid())` |
| `ref X` | عمود `xId` + علاقة `@relation` + FK |
| `createdAt / updatedAt` | `DateTime @default(now())` / `@updatedAt` |
| Enums (role, status, kind, slot, ...) | `enum` في Prisma |
| مصفوفة قيم بسيطة (`zones[]`, `features[]`, `images[]`, `expectedWasteTypes[]`, `preferredDays[]`, `confirmedDays[]`) | Arrays في Postgres (`String[]` / `Int[]`) |
| Object جوه Object (`Facility.address`, `contactPerson`, `Subscription.schedule`, `Pickup.timestamps`) | أعمدة عادية في نفس الجدول (مثال: `addressLine, city, zone, lat, lng`، و`assignedAt ... completedAt`) |
| `User.driver` | جدول `DriverProfile` (`userId` unique, `vehiclePlate`, `zones[]`) |
| مصفوفة Objects (`actualItems`, `statusHistory`, `items` في Manifest/Order, `lines` في Invoice) | جداول فرعية: `PickupItem`, `PickupStatusHistory`, `ManifestItem`, `OrderItem` (فيه Snapshot للاسم والسعر), `OrderStatusHistory`, `InvoiceLine` |
| `webhookRaw` | `Json` |
| `Settings` (Document واحد) | جدول `Settings` فيه صف واحد، والقوائم `treatmentSites[]` و`zones[]` Arrays أو `Json` |
| الفلوس (`priceMonthly`, `amount`, `total`...) | `Decimal(10,2)` مش `Float` |
| الـ Counter بتاع الأرقام التسلسلية | جدول `Counter(key, year, value(` مفتاحه المركّب `)key, year)` |

**الأرقام التسلسلية** (`PK-2026-0001`, `MW-2026-0041`, `OR-2026-0001`, أرقام الفواتير): بتتولد جوه نفس الـ Transaction بالـ Query ده عن طريق `prisma.$queryRaw`:

```sql
INSERT INTO "Counter" (key, year, value) VALUES ($1, $2, 1)
ON CONFLICT (key, year) DO UPDATE SET value = "Counter".value + 1
RETURNING value;
```

ده Atomic، فمفيش رقمين متكررين حتى لو اتنين طلبوا في نفس اللحظة.

**الـ Indexes والـ Unique:** زي القسم 5 بالظبط، وبتتكتب بـ `@@index` و`@unique`. مهم: `Payment.providerOrderId` و`providerTxnId` و`Pickup.qrToken` و`Manifest.verifyToken` و`Manifest.pickupId` Unique.

**خصم الـ Stock:** جوه `prisma.$transaction`، وبـ Query شرطي عشان مايبقاش فيه Stock بالسالب:

```sql
UPDATE "Product" SET stock = stock - $qty WHERE id = $id AND stock >= $qty;
```

لو عدد الصفوف المتأثرة صفر، الـ Order بيتعلّم للمراجعة من الأدمن زي القسم 8.

**التقارير والـ Insights:** الـ Aggregation اللي كان في Mongo بقى `groupBy` في Prisma أو `$queryRaw` بـ `GROUP BY`.

**فحص الملكية:** زي ما هو، كل Query للعميل فيها `where: { facilityId }`.

### **15.2 إعداد Supabase**

- مشروع Supabase واحد. الخطة المجانية تكفي الديمو: قاعدة 500MB، وتخزين 1GB، وبتتوقف بعد 7 أيام من غير استخدام.
- **Connection Strings:**
  - `DATABASE_URL`: الـ Connection Pooler (Transaction mode, port 6543, والـ `?pgbouncer=true&connection_limit=1`) وده اللي بيستخدمه الكود على Vercel.
  - `DIRECT_URL`: الاتصال المباشر (port 5432) وبيستخدمه `prisma migrate` بس.
  - في `schema.prisma`: `url = env("DATABASE_URL"(` و`directUrl = env)"DIRECT_URL")`.
- **Supabase Auth مش مستخدمة.** نظام الـ JWT المخصص وجدول `User` زي ما هم، وSupabase هنا قاعدة بيانات وStorage بس.
- **RLS:** نفعّلها على كل الجداول من غير أي Policy. الـ Prisma بتتصل بصلاحية قوية فمش هتتأثر، لكن أي حد يحاول يوصل للبيانات من الـ Supabase Data API بالـ anon key هيتمنع. الحماية الفعلية للبيانات تفضل في الـ Backend (JWT + Roles + فحص الملكية).
- **Storage:**
  - Buckets: `product-images` (Public)، و`proof-photos` و`manifests` (Private).
  - الرفع من الـ Backend بس باستخدام `SUPABASE_SERVICE_ROLE_KEY`. ممنوع الـ Key ده في الـ Frontend أو الـ Repo.
  - في الـ DB بنخزّن الـ **Path** مش الـ URL (الحقول `images[]`, `proofPhotoUrl`, `pdfUrl` بتشيل Paths).
  - عرض الملفات الـ Private بـ Signed URL قصير المدة، وبيتولد بعد فحص الملكية.
  - الحد الأقصى للملف 50MB، ونصغّر الصور من الـ Frontend قبل الرفع.
- **الـ Seed:** `prisma db seed`، و`npm run seed` بيندهه. نفس محتوى القسم 12.

### **15.3 الـ Deploy على Vercel**

- **مشروعين على Vercel** من نفس الـ Repo: `client` (Vite Static) و`server` (Express كـ Serverless Function)، وكل واحد ليه Root Directory.
- **الـ API والـ Cookies:** `client/vercel.json` فيه Rewrite لـ `/api/v1/*` ناحية الـ `server`، فالطلبات بتبان Same-origin، والـ Refresh Cookie بتشتغل بـ `SameSite=Lax` من غير مشاكل CORS. البديل: دومينين منفصلين مع `SameSite=None; Secure` و`cors` بـ Origin محدد و`credentials: true`.
- **قيود الـ Serverless:**
  - مفيش `app.listen` ولا ملفات دايمة على الـ Disk. الـ Express App بيتصدّر كـ Handler.
  - الـ PDF من PDFKit بيتولد في الذاكرة (Buffer) ويترفع على Supabase Storage مباشرة. خطوط الـ PDF (بما فيها Mono) بتتحط في `server/assets` وتتضمن مع الـ Function.
  - الـ Webhook بتاع Paymob لازم يرد بسرعة، وبيفضل Idempotent بـ `providerTxnId`.
  - `prisma generate` بيشتغل في `postinstall`.
- **الـ Env Vars على `server`:** `DATABASE_URL`, `DIRECT_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `PAYMOB_*`, `CLAUDE_API_KEY`, `RESEND_API_KEY`, `CRON_SECRET`, `DEMO_MODE`. المفاتيح السرية للـ Backend بس.
- **الـ Cron:**
  - في `server/vercel.json`: `crons: [{ path: "/api/v1/internal/cron/daily", schedule: "0 0 * * *" }]`. التوقيت UTC، يعني تقريبًا 02:00 بتوقيت القاهرة (03:00 في الصيف).
  - Vercel بيبعت `Authorization: Bearer $CRON_SECRET`، والـ Endpoint بيرفض أي طلب من غيره.
  - **Job واحد يومي** بيعمل بالترتيب:
    1. التجديد: توليد الـ Invoices، وتحويل `past_due` / `suspended` وإشعاراتهم (القسم 3.2).
    2. لو النهارده **الخميس**: توليد Pickups الأسبوع الجاي (القسم 3.5).
    3. لو النهارده **أول الشهر**: توليد التقارير الشهرية وإشعارها (القسم 7).
  - **ليه Job واحد؟** على Hobby الـ Cron بيشتغل مرة في اليوم بس، والتوقيت مش مضمون بالدقيقة (ممكن يشتغل في أي وقت جوه الساعة). فبنفضّل Job واحد، وبنتخلى عن "الخميس 20:00" بالظبط.
  - **كل خطوة Idempotent:** بتتأكد قبل ما تنشئ حاجة، بـ Unique زي `(subscriptionId, scheduledDate, slot(` للـ Pickups، و`)facilityId, month(` للتقارير، و`)subscriptionId, periodStart)` للـ Invoices. كده لو الـ Job اتنده مرتين أو فاتته نوبة ما يحصلش تكرار.
  - للديمو: زرار "Run daily job now" في صفحة الأدمن بينده نفس الدالة (بصلاحية admin بس).
- **الاختبارات الإضافية:** تأكيد الـ Idempotency للـ Job اليومي، ورفض الـ Endpoint من غير `CRON_SECRET`.
- **التكلفة:** للديمو كله مجاني. للتشغيل التجاري Vercel Pro وSupabase Pro (القرارات 11 و12 في القسم 14).
