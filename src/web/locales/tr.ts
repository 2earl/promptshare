import type { Catalog } from '../i18n';

/** Turkish for promptshare.cc. Keys are the English sentences exactly as the pages write them. */
export const tr: Catalog = {
  months: [
    'Ocak',
    'Şubat',
    'Mart',
    'Nisan',
    'Mayıs',
    'Haziran',
    'Temmuz',
    'Ağustos',
    'Eylül',
    'Ekim',
    'Kasım',
    'Aralık',
  ],
  monthsShort: ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'],
  messages: {
    '2earl account': '2earl hesabı',
    '3–30 lowercase letters, digits or hyphens': '3–30 küçük harf, rakam veya tire',
    '<0>Brief</0> You': '<0>Özet</0> Siz',
    '<0>New tools don’t appear.</0> Disconnect and connect again; assistants keep the list of tools from when you connected.':
      '<0>Yeni araçlar görünmüyor.</0> Bağlantıyı kesip yeniden bağlanın; asistanlar araç listesini bağlandığınız andaki haliyle tutar.',
    '<0>Public</0> Every 2earl user can see this prompt.':
      '<0>Herkese açık</0> Her 2earl kullanıcısı bu prompt’u görebilir.',
    '<0>Sign-in asks again and again.</0> Allow cookies for login.2earl.com, or sign out of other Google accounts in that browser and try again.':
      '<0>Giriş tekrar tekrar soruluyor.</0> login.2earl.com için çerezlere izin verin ya da o tarayıcıda diğer Google hesaplarından çıkış yapıp yeniden deneyin.',
    '<0>Task · done</0>': '<0>Görev · tamamlandı</0>',
    '<0>Task · done</0> for you': '<0>Görev · tamamlandı</0> sizin için',
    '<0>Task · done</0> for {0}': '<0>Görev · tamamlandı</0> {0} için',
    '<0>Task · open</0>': '<0>Görev · açık</0>',
    '<0>Task · open</0> for you': '<0>Görev · açık</0> sizin için',
    '<0>Task · open</0> for {0}': '<0>Görev · açık</0> {0} için',
    '<0>Threat to life or safety (DSA Art. 18).</0> Inform the police at once: the online reporting portal of the police of the German state concerned, or 110 if it is urgent. If it isn’t clear which country is concerned: the German authorities, or Europol. The content is kept as evidence until they have it.':
      '<0>Hayata veya güvenliğe yönelik tehdit (DSA madde 18).</0> Polise hemen bildirin: ilgili Alman eyaletinin polisinin çevrimiçi ihbar portalı ya da acilse 110. Hangi ülkenin ilgili olduğu belli değilse: Alman makamları ya da Europol. İçerik onlara ulaşana kadar delil olarak saklanır.',
    '<0>{0} new</0> Shared': '<0>{0} yeni</0> Paylaşılan',
    '<0>{0} new</0> Yours': '<0>{0} yeni</0> Sizin',
    '<0>“Add a task to Trip planning for @bo: book the hotel.”</0> After you invited someone on this site, they see it in their assistant and can mark it done.':
      '<0>“Trip planning oturumuna @bo için bir görev ekle: oteli ayırt.”</0> Birini bu sitede davet ettikten sonra görevi kendi asistanında görür ve tamamlandı olarak işaretleyebilir.',
    '<0>“Create a session called Trip planning and write a brief: Lisbon, 3–7 May, budget 1,500 €.”</0> Later, in another chat or assistant: “Load my Trip planning session. What’s still open?”':
      '<0>“Trip planning adında bir oturum oluştur ve bir özet yaz: Lizbon, 3–7 Mayıs, bütçe 1.500 €.”</0> Daha sonra başka bir sohbette ya da asistanda: “Trip planning oturumumu yükle. Hâlâ açık olan ne var?”',
    '<0>“Find public prompts for meeting notes and copy the best one to my prompts.”</0> It searches, shows you what it found, and copies the one you pick.':
      '<0>“Toplantı notları için herkese açık prompt’ları bul ve en iyisini prompt’larıma kopyala.”</0> Arar, bulduklarını size gösterir ve seçtiğinizi kopyalar.',
    '<0>“Not saved: this looks like a key or password.”</0> Others can read that session; remove the secret and save again.':
      '<0>“Kaydedilmedi: bu bir anahtar ya da parola gibi görünüyor.”</0> O oturumu başkaları okuyabilir; sırrı çıkarın ve yeniden kaydedin.',
    '<0>“Save this as a prompt called Code review, tagged review.”</0> Your assistant saves the text as a private prompt. Later, in any assistant: “Use my Code review prompt on this diff.”':
      '<0>“Bunu Code review adında, review etiketli bir prompt olarak kaydet.”</0> Asistanınız metni özel bir prompt olarak kaydeder. Daha sonra herhangi bir asistanda: “Code review prompt’umu bu diff üzerinde kullan.”',
    '<0>“This app hasn’t been allowed to do this.”</0> You didn’t tick that permission when signing in. Disconnect and connect again, and tick it.':
      '<0>“Bu uygulamanın bunu yapmasına izin verilmedi.”</0> Giriş yaparken o izni işaretlemediniz. Bağlantıyı kesip yeniden bağlanın ve işaretleyin.',
    '<0>“This session is full.”</0> Delete older entries, or start a new session.':
      '<0>“Bu oturum dolu.”</0> Eski kayıtları silin ya da yeni bir oturum başlatın.',
    '<0>“What did we decide about flights in Trip planning?”</0> It searches that session’s entries.':
      '<0>“Trip planning’de uçuşlar hakkında ne karar vermiştik?”</0> O oturumun kayıtlarında arar.',
    'A 2earl service. Sign-in by <0>login.2earl.com</0>.':
      'Bir 2earl hizmeti. Giriş <0>login.2earl.com</0> üzerinden.',
    'A new session, optionally starting from one of your prompts':
      'Yeni bir oturum; isteğe bağlı olarak prompt’larınızdan biriyle başlayarak',
    'A person will review it and email you the decision. Reference: {0}.':
      'Bir kişi inceleyecek ve kararı size e-postayla bildirecek. Referans: {0}.',
    'A person will review it and email you the decision. Reference: {0}. We also emailed you this confirmation.':
      'Bir kişi inceleyecek ve kararı size e-postayla bildirecek. Referans: {0}. Bu onayı size e-postayla da gönderdik.',
    'A person will review it, and we will email you our decision.':
      'Bir kişi inceleyecek ve kararımızı size e-postayla bildireceğiz.',
    'A person will review it. Reference: {0}.': 'Bir kişi inceleyecek. Referans: {0}.',
    'A prompt needs a title.': 'Bir prompt’un başlığı olmalı.',
    'A report from someone else': 'Başka birinden gelen bildirim',
    'A security log of actions (never their text), kept for 90 days.':
      'İşlemlerin bir güvenlik kaydı (metinleri asla), 90 gün saklanır.',
    'A session can have 20 members, counting open invitations. Remove someone or revoke a link first.':
      'Bir oturumun açık davetler dahil 20 üyesi olabilir. Önce birini çıkarın ya da bir bağlantıyı iptal edin.',
    'A shared session keeps where a conversation stands, so you can continue in another chat, another assistant, or with people you invite.':
      'Paylaşılan bir oturum bir konuşmanın nerede kaldığını tutar; böylece başka bir sohbette, başka bir asistanda ya da davet ettiğiniz kişilerle devam edebilirsiniz.',
    About: 'Hakkında',
    Account: 'Hesap',
    'Add a note, decision, question, task, summary or artifact':
      'Not, karar, soru, görev, özet ya da çıktı ekleyin',
    'Add an entry': 'Kayıt ekleyin',
    'Add entry': 'Kayıt ekle',
    'Add the address': 'Adresi ekleyin',
    'Add this address to your assistant': 'Bu adresi asistanınıza ekleyin',
    'Against the terms of use': 'Kullanım koşullarına aykırı',
    All: 'Tümü',
    'Anything else: <0>contact us</0>.': 'Diğer her şey için: <0>bize ulaşın</0>.',
    Artifact: 'Çıktı',
    Artifacts: 'Çıktılar',
    'Ask for what you need': 'İhtiyacınız olanı isteyin',
    'Assistants that show MCP prompts list your 50 newest prompts there, and <0>Resume a shared session</0>. Pick a prompt and it is sent as your message, with its <1/> filled in from what you type. Pick Resume, name a session, and the assistant reads its brief and what was saved after it. Only your own prompts are listed: text someone else wrote never goes out as your message.':
      'MCP prompt’larını gösteren asistanlar orada en yeni 50 prompt’unuzu ve <0>Paylaşılan bir oturuma devam et</0> seçeneğini listeler. Bir prompt seçin; yazdıklarınızla <1/> doldurularak mesajınız olarak gönderilir. Devam et’i seçip bir oturum adı verin; asistan oturumun özetini ve ondan sonra kaydedilenleri okur. Yalnızca kendi prompt’larınız listelenir: başkasının yazdığı metin asla sizin mesajınız olarak gitmez.',
    'Automated?': 'Otomatik mi?',
    'Before turning this on: enable the Cloudflare Workers Paid plan and onboard promptshare.cc in Email Service → Email Sending. Off: you send the decision yourself from the report’s page.':
      'Bunu açmadan önce: Cloudflare Workers Paid planını etkinleştirin ve promptshare.cc’yi Email Service → Email Sending’e ekleyin. Kapalı: kararı bildirimin sayfasından kendiniz gönderirsiniz.',
    Brief: 'Özet',
    'Brief history': 'Özet geçmişi',
    'By a 2earl user': 'Yazan: bir 2earl kullanıcısı',
    'By name or ID: the brief, open tasks, what changed, then entries':
      'Ada veya kimliğe göre: özet, açık görevler, değişenler, sonra kayıtlar',
    'By {0}': 'Yazan {0}',
    Cancel: 'İptal',
    'Change it': 'Değiştir',
    'Change one of yours; what it replaces is kept':
      'Kendinizinkilerden birini değiştirin; yerine geçtiği metin saklanır',
    'Check it holds nothing private: names, keys, internal details. Public prompts must follow the <0>terms of use</0>.':
      'Özel bir şey içermediğinden emin olun: adlar, anahtarlar, iç ayrıntılar. Herkese açık prompt’lar <0>kullanım koşullarına</0> uymalıdır.',
    'Choose a handle': 'Takma ad seçin',
    'Choose a handle first: it is shown as the author.':
      'Önce bir takma ad seçin: yazar olarak o gösterilir.',
    'Choose the ground: illegal content, or the terms of use.':
      'Gerekçeyi seçin: yasa dışı içerik ya da kullanım koşulları.',
    'Choose why you are reporting it.': 'Neden bildirdiğinizi seçin.',
    'Close without a decision': 'Karar vermeden kapat',
    Closed: 'Kapalı',
    'Closed {0}.': '{0} kapatıldı.',
    'Confirm that the report is accurate and made in good faith.':
      'Bildirimin doğru olduğunu ve iyi niyetle yapıldığını onaylayın.',
    Confirmed: 'Onaylandı',
    // Checked by SaaSCity as it is (DIRECTORY_BADGES in pages.ts): never translate it.
    Consented: 'Rıza verildi',
    'Download everything Prompt Share holds about you, or delete your account, from your 2earl account. Deleting it deletes your prompts, your skills, your sessions and your entries in other people’s sessions.':
      'Prompt Share’in sizinle ilgili tuttuğu her şeyi 2earl hesabınızdan indirin ya da hesabınızı silin. Silmek; prompt’larınızı, becerilerinizi, oturumlarınızı ve başkalarının oturumlarındaki girdilerinizi siler.',
    'Featured on SaaSCity': 'Featured on SaaSCity',
    None: 'Yok',
    'Not chosen': 'Seçilmedi',
    'Not consented': 'Rıza verilmedi',
    'Open your 2earl account': '2earl hesabınızı açın',
    'Others see it on what you publish and share.':
      'Yayımladığınız ve paylaştığınız şeylerde başkaları bunu görür.',
    'Prompt Share on Glama': 'Prompt Share on Glama',
    'Prompt Share on LobeHub': 'Prompt Share on LobeHub',
    // REST API and its tokens; more MCP actions (2026-12-05).
    'Prompt Share API: prompts, skills and sessions over HTTP':
      'Prompt Share API: HTTP üzerinden prompt’lar, beceriler ve oturumlar',
    'Signed in with your 2earl account as <0/>.': '2earl hesabınızla <0/> olarak giriş yaptınız.',
    'Signed in with your 2earl account.': '2earl hesabınızla giriş yaptınız.',
    'The Prompt Share REST API: search, save and change your prompts and skills, install skills and work with shared sessions from your own scripts, with a personal API token.':
      'Prompt Share REST API: kişisel bir API anahtarıyla kendi betiklerinizden prompt’larınızı ve becerilerinizi arayın, kaydedin ve değiştirin, beceri kurun ve paylaşılan oturumlarla çalışın.',
    'Prompt Share API': 'Prompt Share API',
    'The API does what your assistant does through MCP, for your own scripts and tools: search, save and change prompts and skills, install skills, read and write shared sessions. It acts as you, with a personal token only a signed-in person can create.':
      'API, asistanınızın MCP üzerinden yaptıklarını kendi betikleriniz ve araçlarınız için yapar: prompt’ları ve becerileri arayın, kaydedin ve değiştirin, beceri kurun, paylaşılan oturumları okuyun ve yazın. Yalnızca giriş yapmış bir kişinin oluşturabileceği kişisel bir anahtarla sizin adınıza çalışır.',
    'Get a token': 'Anahtar alın',
    'Make a call': 'İstek gönderin',
    Permissions: 'İzinler',
    'Errors and limits': 'Hatalar ve sınırlar',
    Endpoints: 'Uç noktalar',
    'Tokens let your own scripts and tools use Prompt Share as you, through the <0>API</0>.':
      'Anahtarlar, kendi betiklerinizin ve araçlarınızın Prompt Share’i <0>API</0> üzerinden sizin adınıza kullanmasını sağlar.',
    'What you keep': 'Sakladıklarınız',
    'Whether Prompt Share may store sensitive information you save, such as health details.':
      'Sağlık ayrıntıları gibi kaydettiğiniz hassas bilgileri Prompt Share’in saklayıp saklayamayacağı.',
    'With your 2earl account. The API isn’t open to anyone without one.':
      '2earl hesabınızla. API, hesabı olmayan kimseye açık değildir.',
    'Create a token': 'Anahtar oluşturun',
    'On Account → API tokens: name it, tick what it may do, and choose how long it works (30, 90 or 365 days).':
      'Hesap → API anahtarları sayfasında: bir ad verin, neler yapabileceğini işaretleyin ve ne kadar süre çalışacağını seçin (30, 90 ya da 365 gün).',
    'Keep it secret': 'Gizli tutun',
    'It is shown once. Put it where your script reads secrets, never in code you share. Revoke it there when you no longer need it.':
      'Yalnızca bir kez gösterilir. Betiğinizin gizli bilgileri okuduğu yere koyun, asla paylaştığınız koda değil. Artık gerekmediğinde oradan iptal edin.',
    'Send the token in the Authorization header. Requests and answers are JSON.':
      'Anahtarı Authorization başlığında gönderin. İstekler ve yanıtlar JSON’dur.',
    'You consented to Prompt Share storing sensitive information you save.':
      'Kaydettiğiniz hassas bilgileri Prompt Share’in saklamasına rıza gösterdiniz.',
    'You need one to make prompts public or share sessions.':
      'Prompt’ları herkese açık yapmak ya da oturum paylaşmak için bir tane gerekir.',
    'Your prompts about code review:': 'Kod incelemesiyle ilgili prompt’larınız:',
    'Save a prompt:': 'Bir prompt kaydedin:',
    'Install one of your skills in Claude Code:': 'Becerilerinizden birini Claude Code’a kurun:',
    'OpenAPI document': 'OpenAPI belgesi',
    'Every endpoint, with its parameters and answers: the <0>OpenAPI document</0>. Import it into Postman, Bruno or a code generator.':
      'Her uç nokta, parametreleri ve yanıtlarıyla: <0>OpenAPI belgesi</0>. Postman’e, Bruno’ya ya da bir kod üreticisine aktarın.',
    '<0/>: Read your prompts and skills, those shared with you, and public ones.':
      '<0/>: Prompt’larınızı ve becerilerinizi, sizinle paylaşılanları ve herkese açık olanları okuma.',
    '<0/>: Create, change and delete your prompts and skills.':
      '<0/>: Prompt’larınızı ve becerilerinizi oluşturma, değiştirme ve silme.',
    '<0/>: Read and write your shared sessions, including ones other people can see.':
      '<0/>: Başkalarının da görebildikleri dahil, paylaşılan oturumlarınızı okuma ve yazma.',
    '<0/> includes <1/>. Sessions hold whole conversations, so they need their own permission.':
      '<0/>, <1/> iznini de kapsar. Oturumlar konuşmaların tamamını tuttuğu için ayrı bir izin gerektirir.',
    'Making a prompt or skill public, sharing it with someone new, and inviting people to a session are only possible on the website, never with a token: something that reads a token’s output can’t make your things public. Making them private, and stopping sharing, work through the API.':
      'Bir prompt’u ya da beceriyi herkese açık yapmak, yeni biriyle paylaşmak ve insanları bir oturuma davet etmek yalnızca web sitesinde mümkündür, asla bir anahtarla değil: bir anahtarın çıktısını okuyan bir şey sizin şeylerinizi herkese açık yapamaz. Özel yapmak ve paylaşmayı durdurmak API ile çalışır.',
    'An error is a status code and <0/>, with a sentence you can show a person.':
      'Bir hata, bir durum kodu ve bir kişiye gösterebileceğiniz bir cümleyle <0/> olarak gelir.',
    '401 unauthorized': '401 unauthorized',
    '<0>401 unauthorized</0> The token is missing, unknown, expired or revoked.':
      '<0>401 unauthorized</0> Anahtar eksik, bilinmiyor, süresi dolmuş ya da iptal edilmiş.',
    '403 forbidden': '403 forbidden',
    '<0>403 forbidden</0> The token wasn’t allowed this permission. Create one that is.':
      '<0>403 forbidden</0> Anahtara bu izin verilmemiş. İzni olan bir anahtar oluşturun.',
    '404 not_found': '404 not_found',
    '<0>404 not_found</0> Nothing with that ID that you can see.':
      '<0>404 not_found</0> Bu kimlikle görebileceğiniz bir şey yok.',
    '400 invalid': '400 invalid',
    '<0>400 invalid</0> Something in the request isn’t right; the message says what.':
      '<0>400 invalid</0> İstekte bir şey doğru değil; mesaj neyin olduğunu söyler.',
    '409 conflict': '409 conflict',
    '<0>409 conflict</0> Someone changed a session’s brief since you read it: load it again and merge.':
      '<0>409 conflict</0> Siz okuduktan sonra biri oturumun özetini değiştirdi: yeniden yükleyip birleştirin.',
    '429 rate_limited': '429 rate_limited',
    '<0>429 rate_limited</0> More than 120 requests in a minute with one token.':
      '<0>429 rate_limited</0> Bir anahtarla bir dakikada 120’den fazla istek.',
    'Lists come in pages of up to 50: pass <0/> as <1/> for the next one. The same limits apply as on the website and through assistants, and the same rules: another user’s text is theirs.':
      'Listeler en fazla 50’lik sayfalar hâlinde gelir: sonraki için <0/> değerini <1/> olarak gönderin. Web sitesindeki ve asistanlardaki sınırlar ve kurallar burada da geçerlidir: başka bir kullanıcının metni onundur.',
    Endpoint: 'Uç nokta',
    Needs: 'Gereken',
    'Who the token acts as, and what it may do':
      'Anahtarın kimin adına çalıştığı ve neler yapabileceği',
    'Search prompts: yours, shared with you, and public ones':
      'Prompt’larda arayın: sizinkiler, sizinle paylaşılanlar ve herkese açık olanlar',
    read: 'read',
    write: 'write',
    sessions: 'sessions',
    'One prompt with its text; with <0/>, an earlier version of yours':
      'Metniyle bir prompt; <0/> ile sizinkinin eski bir sürümü',
    'The prompt with values for its variables; nothing is stored':
      'Değişkenlerine değerler konmuş prompt; hiçbir şey saklanmaz',
    'Change fields of your prompt; what it replaces is kept as a version':
      'Prompt’unuzun alanlarını değiştirin; değiştirdiği içerik bir sürüm olarak saklanır',
    'Delete your prompt; copies others made stay theirs':
      'Prompt’unuzu silin; başkalarının aldığı kopyalar onlarda kalır',
    'Earlier versions of your prompt, newest first': 'Prompt’unuzun eski sürümleri, en yenisi önce',
    'Make an earlier version current; what it replaces is kept':
      'Eski bir sürümü güncel yapın; değiştirdiği içerik saklanır',
    'Copy a public or shared prompt into yours, as a private prompt':
      'Herkese açık ya da paylaşılmış bir prompt’u özel prompt olarak kendinize kopyalayın',
    'Make your public prompt private, at once': 'Herkese açık prompt’unuzu hemen özel yapın',
    'Who your private prompt is shared with': 'Özel prompt’unuzun kimlerle paylaşıldığı',
    'Stop sharing your prompt with one person': 'Prompt’unuzu bir kişiyle paylaşmayı durdurun',
    'Remove a prompt someone shared with you from your list':
      'Birinin sizinle paylaştığı bir prompt’u listenizden kaldırın',
    'Search skills: yours, shared with you, and public ones':
      'Becerilerde arayın: sizinkiler, sizinle paylaşılanlar ve herkese açık olanlar',
    'One skill, by ID or by the name of one of yours; <0/> for an earlier one':
      'Kimliğiyle ya da sizinkilerden birinin adıyla bir beceri; eski bir sürüm için <0/>',
    'The skill as its SKILL.md file, to install': 'Kurmak için becerinin SKILL.md dosyası',
    'Change fields of your skill; what it replaces is kept as a version':
      'Becerinizin alanlarını değiştirin; değiştirdiği içerik bir sürüm olarak saklanır',
    'Delete your skill; copies others made stay theirs':
      'Becerinizi silin; başkalarının aldığı kopyalar onlarda kalır',
    'Earlier versions of your skill, newest first': 'Becerinizin eski sürümleri, en yenisi önce',
    'Make an earlier version of your skill current': 'Becerinizin eski bir sürümünü güncel yapın',
    'Copy a public or shared skill into yours, under a free name':
      'Herkese açık ya da paylaşılmış bir beceriyi boş bir adla kendinize kopyalayın',
    'Make your public skill private, at once': 'Herkese açık becerinizi hemen özel yapın',
    'Who your private skill is shared with': 'Özel becerinizin kimlerle paylaşıldığı',
    'Stop sharing your skill with one person': 'Becerinizi bir kişiyle paylaşmayı durdurun',
    'Remove a skill someone shared with you from your list':
      'Birinin sizinle paylaştığı bir beceriyi listenizden kaldırın',
    Tags: 'Etiketler',
    'The tags on your prompts and skills, most used first':
      'Prompt’larınızdaki ve becerilerinizdeki etiketler, en çok kullanılan önce',
    'The shared sessions you own or belong to': 'Sahibi ya da üyesi olduğunuz paylaşılan oturumlar',
    'Create a shared session; only you can read it until you invite people':
      'Paylaşılan bir oturum oluşturun; insanları davet edene kadar yalnızca siz okuyabilirsiniz',
    'A session’s brief and entries, newest first':
      'Bir oturumun özeti ve girdileri, en yenisi önce',
    'Delete an entry you wrote (the owner: any entry)':
      'Yazdığınız bir girdiyi silin (sahip: herhangi bir girdiyi)',
    'Replace the brief; earlier versions stay. With <0/>, never over a newer one':
      'Özeti değiştirin; eski sürümler kalır. <0/> ile asla daha yenisinin üzerine yazılmaz',
    'Entries holding all the given words, in one session':
      'Bir oturumda, verilen kelimelerin hepsini içeren girdiler',
    'Delete a session you own, for every member': 'Sahibi olduğunuz bir oturumu her üye için silin',
    'Mark a task open or done, or assign it to a member':
      'Bir görevi açık ya da tamamlandı olarak işaretleyin veya bir üyeye atayın',
    'API tokens': 'API anahtarları',
    'A token lets your own scripts and tools use Prompt Share as you, through the <0>API</0>, with the permissions you choose. Keep it like a password: anyone who has it can act as you until it expires or you revoke it.':
      'Bir anahtar, kendi betiklerinizin ve araçlarınızın Prompt Share’i <0>API</0> üzerinden, seçtiğiniz izinlerle sizin adınıza kullanmasını sağlar. Onu bir parola gibi saklayın: elinde olan herkes, süresi dolana ya da siz iptal edene kadar sizin adınıza işlem yapabilir.',
    'Revoke this token? Scripts using it stop working at once.':
      'Bu anahtar iptal edilsin mi? Onu kullanan betikler hemen çalışmayı bırakır.',
    Revoke: 'İptal et',
    'Revoke token': 'Anahtarı iptal et',
    'Name <0>what it is for, e.g. Backup script</0>':
      'Ad <0>ne için olduğu, ör. Yedekleme betiği</0>',
    'what it is for, e.g. Backup script': 'ne için olduğu, ör. Yedekleme betiği',
    'What it may do': 'Neler yapabilir',
    'Read and write your shared sessions, including ones other people can see':
      'Başkalarının da görebildikleri dahil, paylaşılan oturumlarınızı okuma ve yazma',
    'Works for': 'Geçerlilik süresi',
    '30 days': '30 gün',
    '90 days': '90 gün',
    '365 days': '365 gün',
    'Create token': 'Anahtar oluştur',
    'Manage API tokens': 'API anahtarlarını yönetin',
    'No tokens yet.': 'Henüz anahtar yok.',
    'Your new token “{0}” · shown only now': 'Yeni anahtarınız “{0}” · yalnızca şimdi gösteriliyor',
    'Copy it now: Prompt Share keeps only a fingerprint of it and can’t show it again.':
      'Şimdi kopyalayın: Prompt Share yalnızca parmak izini saklar ve onu bir daha gösteremez.',
    'expires <0>{0}</0>': '<0>{0}</0> sona erer',
    'last used <0>{0}</0>': 'son kullanım <0>{0}</0>',
    'never used': 'hiç kullanılmadı',
    'Give the token a name, so you know later what it is for.':
      'Anahtara bir ad verin, böylece sonradan ne için olduğunu bilirsiniz.',
    'Choose at least one permission.': 'En az bir izin seçin.',
    'Choose how long the token works.': 'Anahtarın ne kadar süre çalışacağını seçin.',
    // API tokens page redesign (2026-12-18).
    'Your tokens': 'Anahtarlarınız',
    '{0} of {1}': '{0}/{1}',
    'Create a token below, then send it with each call to the <0>API</0>.':
      'Aşağıdan bir anahtar oluşturun, ardından onu <0>API</0>’ye yaptığınız her çağrıyla gönderin.',
    'No tokens yet. Create one below, then send it with each call to the <0>API</0>.':
      'Henüz anahtar yok. Aşağıdan bir tane oluşturun, ardından onu <0>API</0>’ye yaptığınız her çağrıyla gönderin.',
    New: 'Yeni',
    'Expires in 1 day': '1 gün içinde sona eriyor',
    'Expires in {0} days': '{0} gün içinde sona eriyor',
    'Created <0>{0}</0>': 'Oluşturuldu: <0>{0}</0>',
    'Last used <0>{0}</0>': 'Son kullanım: <0>{0}</0>',
    'Never used': 'Hiç kullanılmadı',
    'Expires <0>{0}</0>': 'Sona erme: <0>{0}</0>',
    'Revoke {0}': '{0} anahtarını iptal et',
    'e.g. Backup script': 'ör. Yedekleme betiği',
    'What it is for, so you recognise it later.': 'Ne için olduğu; sonradan tanıyabilmeniz için.',
    'Create, change and delete your prompts and skills. Includes read':
      'Prompt’larınızı ve becerilerinizi oluşturma, değiştirme ve silme. Okumayı da kapsar',
    'until <0>{0}</0>': '<0>{0}</0> tarihine kadar',
    'Anyone who has the token can act as you until it expires or you revoke it, so keep it like a password.':
      'Anahtar elinde olan herkes, süresi dolana ya da siz iptal edene kadar sizin adınıza işlem yapabilir; bu yüzden onu bir parola gibi saklayın.',
    'Copy your new token now': 'Yeni anahtarınızı şimdi kopyalayın',
    'Prompt Share keeps only a fingerprint of “{0}” and can’t show it again. Put it where your script reads secrets, never in code you share.':
      'Prompt Share “{0}” anahtarının yalnızca parmak izini saklar ve onu bir daha gösteremez. Onu betiğinizin gizli bilgileri okuduğu yere koyun, asla paylaştığınız koda değil.',
    'Check that it works:': 'Çalıştığını kontrol edin:',
    'Your tags, with how many prompts and skills carry each':
      'Etiketleriniz ve her birini kaç prompt ile becerinin taşıdığı',
    'Who one of your prompts or skills is shared with':
      'Prompt’larınızdan ya da becerilerinizden birinin kimlerle paylaşıldığı',
    'The page where you confirm publishing; it publishes nothing':
      'Yayımlamayı onayladığınız sayfa; kendisi hiçbir şey yayımlamaz',
    'Stop sharing a prompt or skill with one person':
      'Bir prompt’u ya da beceriyi bir kişiyle paylaşmayı durdurun',
    'Remove something shared with you from your list':
      'Sizinle paylaşılan bir şeyi listenizden kaldırın',
    'Search by words or tag, page by page; or list the newest':
      'Kelimelerle ya da etiketle sayfa sayfa arayın veya en yenileri listeleyin',
    'Search skills by words or tag, page by page; or list the newest':
      'Becerilerde kelimelerle ya da etiketle sayfa sayfa arayın veya en yenileri listeleyin',
    // Search engines: titles, a guide per assistant, published lists (2026-12-05).
    'Save prompts and skills once and use them in Claude, ChatGPT, Codex and Gemini through MCP, with no extension. Shared sessions carry a chat to another assistant.':
      'Prompt’ları ve becerileri bir kez kaydedin; eklenti kurmadan, MCP ile Claude, ChatGPT, Codex ve Gemini’de kullanın. Paylaşılan oturumlar bir sohbeti başka bir asistana taşır.',
    'Save the prompts and skills you reuse and the state of your conversations, and use them from Claude, ChatGPT, Gemini, Codex or any MCP client.':
      'Yeniden kullandığınız prompt’ları, becerileri ve konuşmalarınızın durumunu kaydedin; Claude, ChatGPT, Gemini, Codex ya da herhangi bir MCP istemcisinden kullanın.',
    'Prompt Share is a free Model Context Protocol (MCP) server by 2earl that keeps your reusable prompts (with {{variables}} and version history), your agent skills and encrypted shared conversation sessions, so you can use them in any AI assistant without a browser extension.':
      'Prompt Share, 2earl’ın ücretsiz Model Context Protocol (MCP) sunucusudur: yeniden kullanılabilir prompt’larınızı ({{değişkenler}} ve sürüm geçmişiyle), ajan becerilerinizi ve şifrelenmiş paylaşılan konuşma oturumlarınızı saklar; böylece onları tarayıcı eklentisi olmadan her yapay zekâ asistanında kullanırsınız.',
    'What is a skill?': 'Beceri nedir?',
    'A skill is a SKILL.md file: a name, a description of when to use it, and instructions an agent follows. Save your skills in Prompt Share, share them with people or publish them, and install them in Claude Code or any agent that reads SKILL.md.':
      'Beceri bir SKILL.md dosyasıdır: bir ad, ne zaman kullanılacağının açıklaması ve bir ajanın izlediği talimatlar. Becerilerinizi Prompt Share’de saklayın, insanlarla paylaşın ya da yayımlayın ve Claude Code’a veya SKILL.md okuyan herhangi bir ajana kurun.',
    'Yes. Prompt Share is free with a 2earl account, including up to 2,000 prompts, 500 skills and 50 shared sessions with up to 20 members per session.':
      'Evet. Prompt Share bir 2earl hesabıyla ücretsizdir: 2.000 prompt’a, 500 beceriye ve oturum başına 20 üyeye kadar 50 paylaşılan oturuma kadar.',
    'Prompt Share: share AI prompts, skills and sessions via MCP':
      'Prompt Share: MCP ile yapay zekâ prompt, beceri ve oturum paylaşımı',
    'Prompt Share — reusable prompts, skills and shared sessions for AI assistants':
      'Prompt Share — yapay zekâ asistanları için yeniden kullanılabilir prompt’lar, beceriler ve paylaşılan oturumlar',
    'Prompt Share keeps your prompts, your skills and the state of your conversations, so you can pick them up in Claude, ChatGPT, Gemini, Codex or any MCP client, in a new chat, or with people you invite. No browser extension: it is an MCP server your assistant connects to.':
      'Prompt Share, prompt’larınızı, becerilerinizi ve konuşmalarınızın durumunu tutar; böylece onlara Claude, ChatGPT, Gemini, Codex ya da herhangi bir MCP istemcisinde, yeni bir sohbette veya davet ettiğiniz kişilerle devam edebilirsiniz. Tarayıcı eklentisi yok: asistanınızın bağlandığı bir MCP sunucusudur.',
    'Add Prompt Share to Claude, ChatGPT, Gemini, Codex or any MCP client in three steps: add the address, sign in with 2earl, then ask for your prompts, skills and sessions.':
      'Prompt Share’i Claude, ChatGPT, Gemini, Codex ya da herhangi bir MCP istemcisine üç adımda ekleyin: adresi ekleyin, 2earl ile giriş yapın, ardından prompt’larınızı, becerilerinizi ve oturumlarınızı isteyin.',
    'Connect Prompt Share to Claude, ChatGPT, Codex and Gemini':
      'Prompt Share’i Claude, ChatGPT, Codex ve Gemini’ye bağlayın',
    'On claude.ai or in the Claude app: Settings → Connectors → Add custom connector, then paste the address.':
      'claude.ai’de ya da Claude uygulamasında: Settings → Connectors → Add custom connector yolunu izleyip adresi yapıştırın.',
    'Step-by-step guide for {0}': '{0} için adım adım kılavuz',
    'In a terminal, run:': 'Bir terminalde şunu çalıştırın:',
    'Add Prompt Share to {0} as an MCP server':
      '{0} için Prompt Share’i MCP sunucusu olarak ekleyin',
    'How to add Prompt Share to {0} as an MCP server, step by step, then save, find and reuse your prompts and skills from {1}.':
      'Prompt Share’i {0} için adım adım MCP sunucusu olarak ekleyin, ardından prompt’larınızı ve becerilerinizi {1} içinden kaydedin, bulun ve yeniden kullanın.',
    'Add Prompt Share to {0}': '{0} için Prompt Share’i ekleyin',
    'Prompt Share is an MCP server that keeps your prompts, skills and shared sessions. Add it to {0} once, and your assistant can save, find and use them in any chat, and pick up where another assistant left off.':
      'Prompt Share; prompt’larınızı, becerilerinizi ve paylaşılan oturumlarınızı tutan bir MCP sunucusudur. {0} için bir kez ekleyin; asistanınız onları her sohbette kaydedebilir, bulabilir ve kullanabilir, başka bir asistanın bıraktığı yerden devam edebilir.',
    'Steps in {0}': '{0} için adımlar',
    'The first time {0} uses Prompt Share, it opens login.2earl.com. Sign in and tick what it may do: read your prompts and skills, change them, use your shared sessions. You can change this later by connecting again.':
      '{0} Prompt Share’i ilk kez kullandığında login.2earl.com’u açar. Giriş yapın ve neler yapabileceğini işaretleyin: prompt’larınızı ve becerilerinizi okumak, değiştirmek, paylaşılan oturumlarınızı kullanmak. Bunu daha sonra yeniden bağlanarak değiştirebilirsiniz.',
    'What to ask': 'Ne isteyebilirsiniz',
    '{0} active': '{0} etkin',
    '“Save this as a prompt called Code review.”':
      '“Bunu Code review adıyla prompt olarak kaydet.”',
    '<0>“Save this as a prompt called Code review.”</0> Later, in any assistant: “Use my Code review prompt on this diff.”':
      '<0>“Bunu Code review adıyla prompt olarak kaydet.”</0> Sonra, herhangi bir asistanda: “Bu diff için Code review prompt’umu kullan.”',
    '<0>“Save this as a skill called release-notes.”</0> Then, wherever skills are installed: “Install my release-notes skill.”':
      '<0>“Bunu release-notes adıyla beceri olarak kaydet.”</0> Sonra, becerilerin kurulduğu yerde: “release-notes becerimi kur.”',
    '“Create a session called Trip planning and save where we are.”':
      '“Trip planning adlı bir oturum oluştur ve nerede olduğumuzu kaydet.”',
    '<0>“Create a session called Trip planning and save where we are.”</0> Tomorrow, in another assistant: “Load my Trip planning session.”':
      '<0>“Trip planning adlı bir oturum oluştur ve nerede olduğumuzu kaydet.”</0> Yarın, başka bir asistanda: “Trip planning oturumumu yükle.”',
    'Other assistants': 'Diğer asistanlar',
    'Everything about connecting': 'Bağlanmayla ilgili her şey',
    'what to do if something doesn’t work': 'bir şey çalışmazsa ne yapılacağı',
    '<0>Everything about connecting</0>, including the tools, what is stored, limits and <1>what to do if something doesn’t work</1>.':
      '<0>Bağlanmayla ilgili her şey</0>: araçlar, nelerin saklandığı, sınırlar ve <1>bir şey çalışmazsa ne yapılacağı</1>.',
    'Step by step for each assistant:': 'Her asistan için adım adım:',
    'Agent skills (SKILL.md) that 2earl users published: read them, download them, or install them in Claude Code and other agents.':
      '2earl kullanıcılarının yayımladığı ajan becerileri (SKILL.md): okuyun, indirin ya da Claude Code’a ve diğer ajanlara kurun.',
    'Prompts for Claude, ChatGPT, Gemini and other assistants that 2earl users published: read them, or copy them into your own prompts.':
      '2earl kullanıcılarının Claude, ChatGPT, Gemini ve diğer asistanlar için yayımladığı prompt’lar: okuyun ya da kendi prompt’larınıza kopyalayın.',
    // Skills and who can see a prompt or skill (DESIGN §4.5, §4b), 2026-12-05.
    'Earlier versions of one of your skills': 'Becerilerinizden birinin eski sürümleri',
    'Change one of your skills; what it replaces is kept':
      'Becerilerinizden birini değiştirin; değiştirdiği içerik saklanır',
    'Go back to an earlier version of a skill': 'Bir becerinin eski bir sürümüne dönün',
    'The newest {0} are kept, only for you. Restoring one keeps the current text as a version too, so you can go back. This skill is public: a restored version is visible to everyone at once.':
      'En yeni {0} sürüm yalnızca sizin için saklanır. Birini geri yüklemek şimdiki metni de bir sürüm olarak saklar, böylece geri dönebilirsiniz. Bu beceri herkese açık: geri yüklenen sürüm herkese hemen görünür.',
    'No earlier versions yet. One is kept each time you change the skill.':
      'Henüz eski sürüm yok. Beceriyi her değiştirdiğinizde bir sürüm saklanır.',
    'Not restored': 'Geri yüklenmedi',
    Skills: 'Beceriler',
    'Your skills': 'Becerileriniz',
    'New skill': 'Yeni beceri',
    'A skill tells an agent how to do one kind of task. Agents read its description to decide when to use it, then follow its instructions. It is saved as a SKILL.md that Claude Code and other agents can install.':
      'Bir beceri, bir ajana belirli bir işi nasıl yapacağını anlatır. Ajanlar ne zaman kullanacaklarına açıklamasına bakarak karar verir, sonra talimatlarını izler. Claude Code ve diğer ajanların kurabileceği bir SKILL.md olarak kaydedilir.',
    'Use lowercase letters, digits and single hyphens for the name, e.g. release-notes.':
      'Ad için küçük harf, rakam ve tek kısa çizgi kullanın, ör. release-notes.',
    'A skill needs a name.': 'Becerinin bir adı olmalı.',
    'The name can be at most {0} characters.': 'Ad en fazla {0} karakter olabilir.',
    'Names with “anthropic” or “claude” can’t be loaded by Claude. Choose another.':
      '“anthropic” ya da “claude” içeren adları Claude yükleyemez. Başka bir ad seçin.',
    'A skill needs a description: what it does and when to use it.':
      'Becerinin bir açıklaması olmalı: ne yaptığı ve ne zaman kullanılacağı.',
    'The description can’t contain < or >: agents read it as markup.':
      'Açıklamada < ya da > olamaz: ajanlar bunları işaretleme olarak okur.',
    'The instructions are empty.': 'Talimatlar boş.',
    'A skill can be at most {0} KB.': 'Bir beceri en fazla {0} KB olabilir.',
    'You already have a skill named {0}. Choose another name.':
      '{0} adlı bir beceriniz zaten var. Başka bir ad seçin.',
    'You have {0} skills, the most one account can keep. Delete some first.':
      '{0} beceriniz var; bir hesabın tutabileceği en fazla sayı bu. Önce bazılarını silin.',
    'This skill was restricted by moderation and can’t be made public.':
      'Bu beceri moderasyon tarafından kısıtlandı ve herkese açık yapılamaz.',
    'This skill was restricted by moderation and can’t be shared.':
      'Bu beceri moderasyon tarafından kısıtlandı ve paylaşılamaz.',
    'This skill is public: every 2earl user can see it already.':
      'Bu beceri herkese açık: her 2earl kullanıcısı zaten görebiliyor.',
    'This prompt is public: every 2earl user can see it already.':
      'Bu prompt herkese açık: her 2earl kullanıcısı zaten görebiliyor.',
    'This skill is public on the web: anyone can see it already.':
      'Bu beceri web’de herkese açık: herkes zaten görebiliyor.',
    'This prompt is public on the web: anyone can see it already.':
      'Bu prompt web’de herkese açık: herkes zaten görebiliyor.',
    'A skill can be shared with at most {0} people.':
      'Bir beceri en fazla {0} kişiyle paylaşılabilir.',
    'lowercase letters, digits and hyphens, e.g. release-notes':
      'küçük harf, rakam ve kısa çizgi, ör. release-notes',
    'what it does and when an agent should use it; agents choose skills by this':
      'ne yaptığı ve bir ajanın onu ne zaman kullanması gerektiği; ajanlar becerileri buna göre seçer',
    'When to use it <0>what it does and when an agent should use it; agents choose skills by this</0>':
      'Ne zaman kullanılır <0>ne yaptığı ve bir ajanın onu ne zaman kullanması gerektiği; ajanlar becerileri buna göre seçer</0>',
    'Markdown. You can paste a whole SKILL.md: its name and description are read from the top':
      'Markdown. Bir SKILL.md’yi olduğu gibi yapıştırabilirsiniz: adı ve açıklaması baştaki bölümden okunur',
    'Instructions <0>Markdown. You can paste a whole SKILL.md: its name and description are read from the top</0>':
      'Talimatlar <0>Markdown. Bir SKILL.md’yi olduğu gibi yapıştırabilirsiniz: adı ve açıklaması baştaki bölümden okunur</0>',
    'Name <0>lowercase letters, digits and hyphens, e.g. release-notes</0>':
      'Ad <0>küçük harf, rakam ve kısa çizgi, ör. release-notes</0>',
    'Who can see it': 'Kimler görebilir',
    'Only you, and the people you share it with by email.':
      'Yalnızca siz ve e-postayla paylaştığınız kişiler.',
    '2earl users': '2earl kullanıcıları',
    'Everyone signed in with a 2earl account can find, read and copy it, with your handle.':
      '2earl hesabıyla giriş yapmış herkes onu kullanıcı adınızla birlikte bulabilir, okuyabilir ve kopyalayabilir.',
    'Anyone on the web': 'Web’deki herkes',
    'Anyone with the link can read it without signing in, and search engines can list it. Agents can download it.':
      'Bağlantıya sahip herkes giriş yapmadan okuyabilir ve arama motorları onu listeleyebilir. Ajanlar indirebilir.',
    'Anyone with the link can read it without signing in, and search engines can list it. Signed-in users can copy it.':
      'Bağlantıya sahip herkes giriş yapmadan okuyabilir ve arama motorları onu listeleyebilir. Giriş yapmış kullanıcılar kopyalayabilir.',
    'Save skill': 'Beceriyi kaydet',
    'Skill lists': 'Beceri listeleri',
    'Search your skills': 'Becerilerinizde arayın',
    'Skills shared with you': 'Sizinle paylaşılan beceriler',
    'Skills other 2earl users shared with your address. Copy one to change it.':
      'Diğer 2earl kullanıcılarının adresinizle paylaştığı beceriler. Değiştirmek için birini kopyalayın.',
    'Search skills shared with you': 'Sizinle paylaşılan becerilerde arayın',
    'No skills match.': 'Eşleşen beceri yok.',
    'No shared skills match.': 'Eşleşen paylaşılmış beceri yok.',
    'No skills yet. A skill tells an agent how to do one kind of task: write one here, paste a SKILL.md, or ask your assistant to save one.':
      'Henüz beceri yok. Bir beceri, bir ajana belirli bir işi nasıl yapacağını anlatır: burada yazın, bir SKILL.md yapıştırın ya da asistanınızdan kaydetmesini isteyin.',
    'Making it public shows you a preview first.':
      'Herkese açık yapmadan önce bir önizleme gösterilir.',
    'Change who can see it': 'Kimlerin görebileceğini değiştir',
    'They can read, copy and install this skill on promptshare.cc and through their assistant, with your handle as who shared it. They see your changes, but can’t make any. Prompt Share doesn’t email them: they find it under “Shared with you”.':
      'Bu beceriyi promptshare.cc’de ve asistanları aracılığıyla, paylaşan olarak kullanıcı adınızla görerek okuyabilir, kopyalayabilir ve kurabilirler. Değişikliklerinizi görürler ama kendileri değişiklik yapamazlar. Prompt Share onlara e-posta göndermez: “Sizinle paylaşılanlar” altında bulurlar.',
    'Shared with {0} people, the most for one skill.':
      '{0} kişiyle paylaşıldı; bir beceri için en fazla sayı bu.',
    'Download SKILL.md': 'SKILL.md’yi indir',
    'Delete skill': 'Beceriyi sil',
    'See it as others do': 'Başkalarının gördüğü gibi görün',
    'Publish on the web': 'Web’de yayımla',
    'Publish this skill on the web?': 'Bu beceri web’de yayımlansın mı?',
    'Publish this prompt on the web?': 'Bu prompt web’de yayımlansın mı?',
    'Anyone will be able to read it at its own address, without signing in, shown exactly like this, with your handle <0>{0}</0>. Search engines can list it, and agents can download it. Signed-in 2earl users can copy it. Copies people make stay theirs, even if you make it private again later.':
      'Herkes onu kendi adresinde, giriş yapmadan, tam olarak böyle ve kullanıcı adınız <0>{0}</0> ile okuyabilecek. Arama motorları listeleyebilir, ajanlar indirebilir. Giriş yapmış 2earl kullanıcıları kopyalayabilir. Sonradan yeniden özel yapsanız bile insanların aldığı kopyalar onlarda kalır.',
    'Anyone will be able to read it at its own address, without signing in, shown exactly like this, with your handle <0>{0}</0>. Search engines can list it. Signed-in 2earl users can copy it. Copies people make stay theirs, even if you make it private again later.':
      'Herkes onu kendi adresinde, giriş yapmadan, tam olarak böyle ve kullanıcı adınız <0>{0}</0> ile okuyabilecek. Arama motorları listeleyebilir. Giriş yapmış 2earl kullanıcıları kopyalayabilir. Sonradan yeniden özel yapsanız bile insanların aldığı kopyalar onlarda kalır.',
    'Check it holds nothing private: names, keys, internal details, addresses of your own systems. Public skills must follow the <0>terms of use</0>.':
      'Özel bir şey içermediğini kontrol edin: adlar, anahtarlar, iç ayrıntılar, kendi sistemlerinizin adresleri. Herkese açık beceriler <0>kullanım koşullarına</0> uymalıdır.',
    'Keep it as it is': 'Olduğu gibi bırak',
    'Make this skill public to 2earl users?': 'Bu beceri 2earl kullanıcılarına açılsın mı?',
    'Make this prompt public to 2earl users?': 'Bu prompt 2earl kullanıcılarına açılsın mı?',
    'Make public to 2earl users': '2earl kullanıcılarına aç',
    'Delete skill “{0}”?': '“{0}” becerisi silinsin mi?',
    'What to explore': 'Neyi keşfetmek istersiniz',
    'Explore public skills': 'Herkese açık becerileri keşfedin',
    'Public skills': 'Herkese açık beceriler',
    'Skills other 2earl users chose to share. Copy one into your own skills to use or change it.':
      'Diğer 2earl kullanıcılarının paylaşmayı seçtiği beceriler. Kullanmak ya da değiştirmek için birini kendi becerilerinize kopyalayın.',
    'Search public skills': 'Herkese açık becerilerde arayın',
    'No public skills yet.': 'Henüz herkese açık beceri yok.',
    'No public skills match.': 'Eşleşen herkese açık beceri yok.',
    '“Save this as a skill called release-notes.”':
      '“Bunu release-notes adıyla beceri olarak kaydet.”',
    '<0>“Save this as a skill called release-notes.”</0> Later, in Claude Code: “Install my release-notes skill.” The assistant writes it to your skills folder after you agree.':
      '<0>“Bunu release-notes adıyla beceri olarak kaydet.”</0> Sonra, Claude Code’da: “release-notes becerimi kur.” Asistan, siz onay verdikten sonra onu beceri klasörünüze yazar.',
    'Read your prompts and skills, those shared with you, and public ones':
      'Prompt’larınızı ve becerilerinizi, sizinle paylaşılanları ve herkese açık olanları okuma',
    'Search skills by words; or list the newest':
      'Becerilerde kelimelerle arayın ya da en yenileri listeleyin',
    'One skill as its SKILL.md, to follow or install':
      'İzlemek ya da kurmak için bir beceri, SKILL.md olarak',
    'Create, change and delete your prompts and skills':
      'Prompt’larınızı ve becerilerinizi oluşturma, değiştirme ve silme',
    'Save a new private skill': 'Yeni bir özel beceri kaydedin',
    'Change one of your skills': 'Becerilerinizden birini değiştirin',
    'Copy a public or shared skill into yours':
      'Herkese açık ya da paylaşılmış bir beceriyi kendinize kopyalayın',
    'Make your public skill private': 'Herkese açık becerinizi özel yapın',
    'Delete one of your skills': 'Becerilerinizden birini silin',
    'Making a prompt or skill public, sharing it with someone, and inviting people to a session are only possible here on the website, never through an assistant: text an assistant reads can’t make it share your things.':
      'Bir prompt’u ya da beceriyi herkese açık yapmak, birisiyle paylaşmak ve insanları bir oturuma davet etmek yalnızca burada, web sitesinde mümkündür, asla bir asistan aracılığıyla değil: asistanın okuduğu bir metin onu sizin şeylerinizi paylaşmaya yönlendiremez.',
    'Your prompts and skills, as you or your assistant saved them.':
      'Prompt’larınız ve becerileriniz, siz ya da asistanınız nasıl kaydettiyse öyle.',
    'Prompts up to {0} KB, {1} per account. Skills up to {2} KB, {3} per account. Session entries up to {4} KB, briefs up to {5} KB, {6} MB per session, {7} sessions per account, {8} members per session.':
      'Prompt’lar en fazla {0} KB, hesap başına {1}. Beceriler en fazla {2} KB, hesap başına {3}. Oturum girdileri en fazla {4} KB, özetler en fazla {5} KB, oturum başına {6} MB, hesap başına {7} oturum, oturum başına {8} üye.',
    'Keep the skills you write for agents: a name, when to use it, and instructions. Install one in Claude Code or any agent that reads SKILL.md, or ask your assistant to follow it.':
      'Ajanlar için yazdığınız becerileri saklayın: bir ad, ne zaman kullanılacağı ve talimatlar. Birini Claude Code’a ya da SKILL.md okuyan herhangi bir ajana kurun veya asistanınızdan onu izlemesini isteyin.',
    'Public on the web': 'Web’de herkese açık',
    '<0>Public on the web</0>': '<0>Web’de herkese açık</0>',
    '<0>2earl users</0>': '<0>2earl kullanıcıları</0>',
    '<0>Public on the web</0> {0}': '<0>Web’de herkese açık</0> {0}',
    '<0>2earl users</0> {0}': '<0>2earl kullanıcıları</0> {0}',
    'Edit your skill': 'Becerinizi düzenleyin',
    'To install it in Claude Code, save the file as <0/>. Read it first: a skill is instructions your agent will follow.':
      'Claude Code’a kurmak için dosyayı <0/> olarak kaydedin. Önce okuyun: bir beceri, ajanınızın izleyeceği talimatlardır.',
    'Sign in to copy': 'Kopyalamak için giriş yapın',
    'Prompts 2earl users published on the web. <0>Sign in</0> to copy them and to see what is shared only with 2earl users.':
      '2earl kullanıcılarının web’de yayımladığı prompt’lar. Kopyalamak ve yalnızca 2earl kullanıcılarıyla paylaşılanları görmek için <0>giriş yapın</0>.',
    'Skills 2earl users published on the web. <0>Sign in</0> to copy them and to see what is shared only with 2earl users.':
      '2earl kullanıcılarının web’de yayımladığı beceriler. Kopyalamak ve yalnızca 2earl kullanıcılarıyla paylaşılanları görmek için <0>giriş yapın</0>.',
    'Public: every 2earl user can see it. Changed <0>{0}</0>.':
      'Herkese açık: her 2earl kullanıcısı görebilir. <0>{0}</0> değiştirildi.',
    'Public on the web: anyone can see it. Changed <0>{0}</0>.':
      'Web’de herkese açık: herkes görebilir. <0>{0}</0> değiştirildi.',
    'Public: every 2earl user can see it. Changed <0>{0}</0>. <1>{1}</1>.':
      'Herkese açık: her 2earl kullanıcısı görebilir. <0>{0}</0> değiştirildi. <1>{1}</1>.',
    'Public on the web: anyone can see it. Changed <0>{0}</0>. <1>{1}</1>.':
      'Web’de herkese açık: herkes görebilir. <0>{0}</0> değiştirildi. <1>{1}</1>.',
    'Private: only you can see it. Changed <0>{0}</0>. Copied from another skill.':
      'Özel: yalnızca siz görebilirsiniz. <0>{0}</0> değiştirildi. Başka bir beceriden kopyalandı.',
    'Not copied': 'Kopyalanmadı',
    // Start page and How to connect, 2026-12-05 (UX pass).
    'Connect your assistant': 'Asistanınızı bağlayın',
    'Saved once': 'Bir kez kaydedildi',
    'Asked for by name, in any assistant': 'Her asistanda adıyla istenir',
    'You, in Claude': 'Siz, Claude’da',
    'Use my Code review prompt. Focus on security.':
      'Kod incelemesi prompt’umu kullan. Güvenliğe odaklan.',
    'You, next week, in ChatGPT': 'Siz, bir hafta sonra, ChatGPT’de',
    'Code review this one too, in Turkish.': 'Bunu da Kod incelemesi ile incele, Türkçe yanıtla.',
    'Start in three steps': 'Üç adımda başlayın',
    'Add Prompt Share to your assistant': 'Prompt Share’i asistanınıza ekleyin',
    'Paste this address where your assistant adds a connector or MCP server.':
      'Bu adresi, asistanınızda bağlayıcı ya da MCP sunucusu eklenen yere yapıştırın.',
    'Prompt Share’s address': 'Prompt Share’in adresi',
    Auto: 'Otomatik',
    'Clear search': 'Aramayı temizle',
    Copy: 'Kopyala',
    Dark: 'Koyu',
    'Fill variables': 'Değişkenleri doldur',
    Light: 'Açık',
    Reset: 'Sıfırla',
    Theme: 'Tema',
    Copied: 'Kopyalandı',
    'Where to paste it in Claude, ChatGPT, Gemini, Codex and Antigravity':
      'Claude, ChatGPT, Gemini, Codex ve Antigravity’de nereye yapıştırılır',
    'Your assistant opens the sign-in page. You choose what it may do: read your prompts, change them, use your sessions.':
      'Asistanınız giriş sayfasını açar. Neler yapabileceğini siz seçersiniz: prompt’larınızı okumak, değiştirmek, oturumlarınızı kullanmak.',
    '“Save this as a prompt called Code review.” Later, in any assistant: “Use my Code review prompt on this diff.”':
      '“Bunu Code review adıyla prompt olarak kaydet.” Sonra, herhangi bir asistanda: “Bu diff için Code review prompt’umu kullan.”',
    'On this page': 'Bu sayfada',
    'Settings → Connectors → Add custom connector, then paste the address.':
      'Settings → Connectors → Add custom connector yolunu izleyip adresi yapıştırın.',
    'In Claude Code, run:': 'Claude Code’da şunu çalıştırın:',
    'Turn on developer mode in the settings, create an app with the address, and choose OAuth.':
      'Ayarlardan geliştirici modunu açın, adresle bir uygulama oluşturun ve OAuth’u seçin.',
    'Add it:': 'Ekleyin:',
    'Then sign in:': 'Ardından giriş yapın:',
    'Install the extension:': 'Uzantıyı kurun:',
    'You need Docker Desktop. In a terminal, make a catalog with Prompt Share in it:':
      'Docker Desktop gerekir. Bir terminalde, içinde Prompt Share olan bir katalog oluşturun:',
    'Make a profile that uses it:': 'Bu kataloğu kullanan bir profil oluşturun:',
    'Connect your assistant to the profile. For Cursor, run this in your project’s folder:':
      'Asistanınızı profile bağlayın. Cursor için şunu projenizin klasöründe çalıştırın:',
    'Or add the address yourself:': 'Ya da adresi kendiniz ekleyin:',
    'Gemini app': 'Gemini uygulaması',
    'On gemini.google.com: Settings → Connected Apps → Add a custom app, then paste the address.':
      'gemini.google.com’da: Settings → Connected Apps → Add a custom app yolunu izleyip adresi yapıştırın.',
    'Add this under <0/> in <1/>, then choose Authenticate next to it:':
      '<1/> dosyasında <0/> altına şunu ekleyin, ardından yanındaki Authenticate’i seçin:',
    'Show all {0} tools': '{0} aracın tümünü göster',
    'Create session': 'Oturum oluştur',
    // SEO & FAQ, 2026-12-05.
    'Prompt Share — reusable prompts and shared sessions for AI assistants':
      'Prompt Share — yapay zeka asistanları için yeniden kullanılabilir prompt’lar ve paylaşılan oturumlar',
    'Save the prompts you reuse and the state of your conversations, and use them from Claude, ChatGPT, Gemini, Codex or any MCP client.':
      'Yeniden kullandığınız prompt’ları ve konuşmalarınızın durumunu kaydedin; Claude, ChatGPT, Gemini, Codex ya da herhangi bir MCP istemcisinden kullanın.',
    'Frequently asked questions': 'Sık sorulan sorular',
    'What is Prompt Share?': 'Prompt Share nedir?',
    'Prompt Share is a free Model Context Protocol (MCP) server by 2earl that keeps your reusable prompts (with {{variables}} and version history) and encrypted shared conversation sessions so you can use them in any AI assistant.':
      'Prompt Share, 2earl tarafından sunulan ücretsiz bir Model Context Protocol (MCP) sunucusudur. Yeniden kullanılabilir prompt’larınızı ({{değişkenler}} ve sürüm geçmişiyle) ve şifrelenmiş paylaşılan konuşma oturumlarınızı saklar; böylece onları herhangi bir yapay zeka asistanında kullanabilirsiniz.',
    'Which AI assistants work with Prompt Share?':
      'Hangi yapay zeka asistanları Prompt Share ile çalışır?',
    'Prompt Share works with Claude, Claude Code, ChatGPT, Codex, Gemini, Gemini CLI, Antigravity, and any assistant or editor that supports remote MCP servers over Streamable HTTP.':
      'Prompt Share; Claude, Claude Code, ChatGPT, Codex, Gemini, Gemini CLI, Antigravity ve Streamable HTTP üzerinden uzak MCP sunucularını destekleyen tüm asistan ve editörlerle çalışır.',
    'Setup steps for each assistant': 'Her asistan için kurulum adımları',
    'Does Prompt Share read my chat history?': 'Prompt Share sohbet geçmişimi okur mu?',
    'No. Prompt Share never reads your chat history and builds no profile of you. It stores only the prompts and session notes that you or your assistant explicitly save, encrypted and hosted in the EU.':
      'Hayır. Prompt Share sohbet geçmişinizi asla okumaz ve hakkınızda profil oluşturmaz. Yalnızca sizin ya da asistanınızın açıkça kaydettiği prompt’ları ve oturum notlarını şifrelenmiş olarak AB’de saklar.',
    'Is Prompt Share free?': 'Prompt Share ücretsiz mi?',
    'Yes. Prompt Share is free with a 2earl account, including up to 2,000 prompts and 50 shared sessions with up to 20 members per session.':
      'Evet. Prompt Share bir 2earl hesabıyla ücretsizdir; hesap başına 2.000’e kadar prompt ve her biri 20 üyeye kadar 50 paylaşılan oturum içerir.',
    'All limits': 'Tüm sınırlar',
    Connect: 'Bağlan',
    Contact: 'İletişim',
    Content: 'İçerik',
    Contest: 'İtiraz',
    'Contest the decision': 'Karara itiraz edin',
    'Contest {0}': 'İtiraz {0}',
    'Copies other people made stay theirs. This can’t be undone.':
      'Başkalarının yaptığı kopyalar onlarda kalır. Bu geri alınamaz.',
    'Copy a public or shared prompt into yours':
      'Herkese açık ya da paylaşılan bir prompt’u kendinizinkilere kopyalayın',
    'Copy to my prompts': 'Prompt’larıma kopyala',
    Create: 'Oluştur',
    'Create link': 'Bağlantı oluştur',
    'Create, change and delete your prompts': 'Prompt’larınızı oluşturma, değiştirme ve silme',
    Current: 'Güncel',
    Date: 'Tarih',
    Decide: 'Karar ver',
    Decision: 'Karar',
    Decisions: 'Kararlar',
    Delete: 'Sil',
    'Delete a session you own': 'Sahibi olduğunuz bir oturumu silin',
    'Delete an entry you wrote': 'Yazdığınız bir kaydı silin',
    'Delete one of yours': 'Kendinizinkilerden birini silin',
    'Delete prompt': 'Prompt’u sil',
    'Delete prompt “{0}”?': '“{0}” prompt’u silinsin mi?',
    'Delete session': 'Oturumu sil',
    'Delete session “{0}”?': '“{0}” oturumu silinsin mi?',
    Does: 'Yapar',
    'Download as Markdown': 'Markdown olarak indir',
    'Download everything Prompt Share holds about you, or delete your account, from <0>your 2earl account</0>. Deleting it deletes your prompts, your sessions and your entries in other people’s sessions.':
      'Prompt Share’in hakkınızda tuttuğu her şeyi indirin ya da hesabınızı silin: <0>2earl hesabınızdan</0>. Silmek prompt’larınızı, oturumlarınızı ve başkalarının oturumlarındaki kayıtlarınızı siler.',
    'Download or delete everything from your <0>2earl account</0>. Details: <1>privacy policy</1>.':
      'Her şeyi <0>2earl hesabınızdan</0> indirin ya da silin. Ayrıntılar: <1>gizlilik politikası</1>.',
    'Earlier versions': 'Eski sürümler',
    'Earlier versions of one of yours': 'Kendinizinkilerden birinin eski sürümleri',
    'Earlier versions: {0}': 'Eski sürümler: {0}',
    'Edit the brief': 'Özeti düzenleyin',
    Email: 'E-posta',
    'Email address of their 2earl account': '2earl hesaplarının e-posta adresi',
    'Email reporters a confirmation of receipt and the decision, from noreply@promptshare.cc':
      'Bildirenlere, noreply@promptshare.cc adresinden alındı onayı ve kararı e-postayla gönder',
    'Email to the reporter': 'Bildirene e-posta',
    'Open in your mail app': 'E-posta uygulamanızda açın',
    To: 'Kime',
    Subject: 'Konu',
    Text: 'Metin',
    'Email, for the answer': 'Yanıt için e-posta',
    'Emailed automatically': 'Otomatik olarak e-postayla gönderildi',
    'Emailed to you': 'Size e-postayla gönderildi',
    'Enter an email address we can answer.': 'Yanıt verebileceğimiz bir e-posta adresi girin.',
    'Enter your email address, so we can tell you what we decided.':
      'Ne karar verdiğimizi bildirebilmemiz için e-posta adresinizi girin.',
    'Enter your name.': 'Adınızı girin.',
    Entries: 'Kayıtlar',
    'Entry in “{0}”': '“{0}” oturumundaki kayıt',
    'Every entry is deleted, for every member. This can’t be undone.':
      'Her kayıt, her üye için silinir. Bu geri alınamaz.',
    'Every signed-in 2earl user will be able to find, read and copy it, shown exactly like this, with your handle <0>{0}</0>. Copies people make stay theirs, even if you make it private again later.':
      'Giriş yapmış her 2earl kullanıcısı onu, tam olarak böyle ve <0>{0}</0> takma adınızla bulabilecek, okuyabilecek ve kopyalayabilecek. İnsanların yaptığı kopyalar, siz onu daha sonra yeniden özel yapsanız bile onlarda kalır.',
    Examples: 'Örnekler',
    'Explain the decision: the author reads this as the statement of reasons.':
      'Kararı açıklayın: yazar bunu gerekçe beyanı olarak okur.',
    'Explain why': 'Nedenini açıklayın',
    'Explain why the content is illegal or breaks the terms.':
      'İçeriğin neden yasa dışı olduğunu ya da koşulları çiğnediğini açıklayın.',
    Explore: 'Keşfet',
    'Explore public prompts': 'Herkese açık prompt’ları keşfedin',
    'Find entries in one session': 'Bir oturumdaki kayıtları bulun',
    'Go back to an earlier version': 'Eski bir sürüme dönün',
    'Go to the start page': 'Ana sayfaya gidin',
    'Good faith': 'İyi niyet',
    Ground: 'Gerekçe',
    Handle: 'Takma ad',
    'Hello {0},': 'Merhaba {0},',
    'Hello,': 'Merhaba,',
    'How to connect': 'Nasıl bağlanılır',
    'How to connect Claude, ChatGPT, Codex, Gemini and Antigravity':
      'Claude, ChatGPT, Codex, Gemini ve Antigravity nasıl bağlanır',
    'Save the prompts you reuse once and use them in Claude, ChatGPT, Gemini, Codex or any MCP client. Keep where a conversation stands and pick it up in another chat.':
      'Yeniden kullandığınız prompt’ları bir kez kaydedin; Claude, ChatGPT, Gemini, Codex ya da herhangi bir MCP istemcisinde kullanın. Bir konuşmanın nerede kaldığını saklayın ve başka bir sohbette devam edin.',
    'Add Prompt Share to Claude, ChatGPT, Gemini, Codex or any MCP client in three steps: add the address, sign in with 2earl, then ask for your prompts and sessions.':
      'Prompt Share’i Claude, ChatGPT, Gemini, Codex ya da herhangi bir MCP istemcisine üç adımda ekleyin: adresi ekleyin, 2earl ile giriş yapın, ardından prompt’larınızı ve oturumlarınızı isteyin.',
    'I believe what I am reporting is accurate and complete, and I report it in good faith.':
      'Bildirdiğim şeyin doğru ve eksiksiz olduğuna inanıyorum ve iyi niyetle bildiriyorum.',
    'I consent': 'Rıza gösteriyorum',
    'I don’t consent': 'Rıza göstermiyorum',
    'I explicitly consent to Prompt Share storing health information and other special categories of personal data (Art. 9 GDPR) that I choose to save in my prompts, skills and shared sessions, only to keep them for me and show them to the people I choose. I can withdraw this consent at any time on my account page.':
      'Prompt’larımda, becerilerimde ve paylaşılan oturumlarımda kaydetmeyi seçtiğim sağlık bilgilerini ve diğer özel nitelikli kişisel verileri (GDPR madde 9) Prompt Share’in, yalnızca benim için saklamak ve seçtiğim kişilere göstermek amacıyla saklamasına açıkça rıza gösteriyorum. Bu rızayı hesap sayfamdan istediğim zaman geri alabilirim.',
    'If sending fails, reporters still see their confirmation on the page, and each report’s page offers the decision email for you to send, as when this is off.':
      'Gönderim başarısız olursa bildirenler onaylarını yine sayfada görür ve her bildirimin sayfası, bu kapalıyken olduğu gibi, karar e-postasını sizin göndermeniz için sunar.',
    'If something doesn’t work': 'Bir şey çalışmazsa',
    'If you didn’t send this report, you can ignore this email.':
      'Bu bildirimi siz göndermediyseniz bu e-postayı yok sayabilirsiniz.',
    'If you disagree': 'Katılmıyorsanız',
    'If you withdraw consent, Prompt Share can’t find such information for you: delete the prompts, skills and entries that hold it, or your whole account at <0>login.2earl.com</0>.':
      'Rızanızı geri alırsanız Prompt Share bu tür bilgileri sizin için bulamaz: onları içeren prompt’ları, becerileri ve kayıtları ya da <0>login.2earl.com</0> adresinden tüm hesabınızı silin.',
    'Illegal content': 'Yasa dışı içerik',
    Imprint: 'Künye',
    'In your assistant, add a custom connector (or "MCP server") with the address above. Where to find it in each assistant is below.':
      'Asistanınızda yukarıdaki adresle özel bir bağlayıcı (ya da "MCP sunucusu") ekleyin. Her asistanda nerede olduğu aşağıda.',
    'In each assistant': 'Her asistanda',
    '<0>Claude</0>: Settings → Connectors → Add custom connector, then paste the address. In Claude Code: <1/>.':
      '<0>Claude</0>: Settings → Connectors → Add custom connector yolunu izleyip adresi yapıştırın. Claude Code’da: <1/>.',
    '<0>ChatGPT</0>: turn on developer mode in the settings, create an app with the address, and choose OAuth.':
      '<0>ChatGPT</0>: ayarlardan geliştirici modunu açın, adresle bir uygulama oluşturun ve OAuth’u seçin.',
    '<0>Gemini</0> (gemini.google.com): Settings → Connected Apps → Add a custom app, then paste the address.':
      '<0>Gemini</0> (gemini.google.com): Settings → Connected Apps → Add a custom app yolunu izleyip adresi yapıştırın.',
    '<0>Antigravity</0>: add <1/> under <2/> in <3/>, then choose Authenticate next to it.':
      '<0>Antigravity</0>: <3/> dosyasında <2/> altına <1/> ekleyin, ardından yanındaki Authenticate’i seçin.',
    'Invite someone': 'Birini davet edin',
    'It breaks the terms of use': 'Kullanım koşullarını çiğniyor',
    'It involves child sexual abuse': 'Çocuk cinsel istismarı içeriyor',
    'It is illegal': 'Yasa dışı',
    Join: 'Katıl',
    'Join a shared session': 'Paylaşılan bir oturuma katılın',
    'Join “{0}”?': '“{0}” oturumuna katılınsın mı?',
    'Keep it': 'Tut',
    'Keep it private': 'Özel tut',
    Kind: 'Tür',
    Label: 'Etiket',
    'Label and assignee': 'Etiket ve atanan kişi',
    Language: 'Dil',
    Launch: 'Başlat',
    'Leave session': 'Oturumdan ayrıl',
    'Leave this empty, or enter an email address we can answer.':
      'Bunu boş bırakın ya da yanıt verebileceğimiz bir e-posta adresi girin.',
    Limits: 'Sınırlar',
    'Link for someone who can add entries': 'Kayıt ekleyebilecek biri için bağlantı',
    'Link for someone who can read': 'Okuyabilecek biri için bağlantı',
    'Link not valid': 'Bağlantı geçerli değil',
    'Link to the content': 'İçeriğin bağlantısı',
    Main: 'Ana menü',
    'Make public': 'Herkese açık yap',
    'Make public…': 'Herkese açık yap…',
    'Make this prompt public?': 'Bu prompt herkese açık yapılsın mı?',
    'Make your public prompt private': 'Herkese açık prompt’unuzu özel yapın',
    'Making a prompt public, sharing it with someone, and inviting people to a session are only possible here on the website, never through an assistant: text an assistant reads can’t make it share your things.':
      'Bir prompt’u herkese açık yapmak, biriyle paylaşmak ve kişileri bir oturuma davet etmek yalnızca burada, web sitesinde mümkündür, asla bir asistan üzerinden değil: bir asistanın okuduğu metin onun sizin şeylerinizi paylaşmasına yol açamaz.',
    'Mark a task done, or assign it': 'Bir görevi tamamlandı olarak işaretleyin ya da atayın',
    'Mark done': 'Tamamlandı olarak işaretle',
    Message: 'Mesaj',
    'Message sent': 'Mesaj gönderildi',
    Moderation: 'Moderasyon',
    'Moderation decision': 'Moderasyon kararı',
    'Moderation decisions about your content': 'İçeriğinizle ilgili moderasyon kararları',
    'Moderation suspended your publishing until {0}. See your account page for the reasons.':
      'Moderasyon, yayımlama hakkınızı {0} tarihine kadar askıya aldı. Gerekçeler için hesap sayfanıza bakın.',
    Name: 'Ad',
    'Name and email are needed unless the report concerns child sexual abuse.':
      'Bildirim çocuk cinsel istismarıyla ilgili değilse ad ve e-posta gereklidir.',
    'Name the law the content breaks.': 'İçeriğin çiğnediği yasayı belirtin.',
    'New invitation link': 'Yeni davet bağlantısı',
    'New prompt': 'Yeni prompt',
    'New session': 'Yeni oturum',
    'New tools don’t appear.': 'Yeni araçlar görünmüyor.',
    No: 'Hayır',
    'No action': 'İşlem yok',
    'No brief yet. The brief says where things stand: the goal, decisions, open questions and next steps. Assistants read it first.':
      'Henüz özet yok. Özet işlerin nerede olduğunu söyler: hedef, kararlar, açık sorular ve sonraki adımlar. Asistanlar önce onu okur.',
    'No earlier versions yet. One is kept each time you change the prompt.':
      'Henüz eski sürüm yok. Prompt’u her değiştirdiğinizde bir sürüm saklanır.',
    'No entries yet. Ask your assistant to save where your conversation stands, or add one above.':
      'Henüz kayıt yok. Asistanınızdan konuşmanızın nerede kaldığını kaydetmesini isteyin ya da yukarıdan bir tane ekleyin.',
    'No prompts match.': 'Eşleşen prompt yok.',
    'No prompts yet. Save one here, or ask your assistant to save one.':
      'Henüz prompt yok. Burada bir tane kaydedin ya da asistanınızdan kaydetmesini isteyin.',
    'No public prompts match.': 'Eşleşen herkese açık prompt yok.',
    'No public prompts yet.': 'Henüz herkese açık prompt yok.',
    'No sessions yet.': 'Henüz oturum yok.',
    'No shared prompts match.': 'Eşleşen paylaşılan prompt yok.',
    'No. A person reviewed the content and decided.':
      'Hayır. İçeriği bir kişi inceledi ve karar verdi.',
    Nobody: 'Kimse',
    'Not allowed': 'İzin verilmiyor',
    'Not emailed': 'E-postayla gönderilmedi',
    'Not found': 'Bulunamadı',
    'Not made public': 'Herkese açık yapılmadı',
    'Not now': 'Şimdi değil',
    'Not saved: the brief was changed by another member while you were editing. That version is shown above and your text is still in the box. Combine the two and save again.':
      'Kaydedilmedi: siz düzenlerken özet başka bir üye tarafından değiştirildi. O sürüm yukarıda gösteriliyor ve sizin metniniz hâlâ kutuda. İkisini birleştirip yeniden kaydedin.',
    'Not saved: this looks like a {0}, and other people can read this session. Remove it and save again.':
      'Kaydedilmedi: bu bir {0} gibi görünüyor ve bu oturumu başka kişiler okuyabilir. Onu çıkarın ve yeniden kaydedin.',
    'Not signed in': 'Giriş yapılmadı',
    Note: 'Not',
    Notes: 'Notlar',
    'Nothing closed yet.': 'Henüz kapatılan bir şey yok.',
    'Nothing shared with you yet.': 'Henüz sizinle paylaşılan bir şey yok.',
    'Nothing to review. New reports, contests and contact messages appear here.':
      'İncelenecek bir şey yok. Yeni bildirimler, itirazlar ve iletişim mesajları burada görünür.',
    'One prompt with its text; fills its {{variables}}':
      'Metniyle tek bir prompt; {{değişkenlerini}} doldurur',
    'Only join sessions of people you trust. What they write there reaches your assistant when it loads the session.':
      'Yalnızca güvendiğiniz kişilerin oturumlarına katılın. Orada yazdıkları, asistanınız oturumu yüklediğinde ona ulaşır.',
    Open: 'Açık',
    'Or paste this address into your browser:': 'Ya da bu adresi tarayıcınıza yapıştırın:',
    'Others see you as <0>{0}</0>. <1>Change it</1>':
      'Diğerleri sizi <0>{0}</0> olarak görür. <1>Değiştir</1>',
    'Our decision on your report': 'Bildiriminizle ilgili kararımız',
    'Our decision: {0}.': 'Kararımız: {0}.',
    'Part {0} of {1}': 'Bölüm {0}/{1}',
    'Paste the link to the content, starting with https://promptshare.cc/.':
      'İçeriğin bağlantısını https://promptshare.cc/ ile başlayacak şekilde yapıştırın.',
    People: 'Kişiler',
    'People and settings': 'Kişiler ve ayarlar',
    Privacy: 'Gizlilik',
    'Privacy policy': 'Gizlilik politikası',
    'May Prompt Share count visits to its public pages with Google Analytics? It sets cookies and sends your visit to Google. Nothing is loaded unless you allow it. <0>Privacy policy</0>':
      'Prompt Share, herkese açık sayfalarının ziyaretlerini Google Analytics ile sayabilir mi? Bu, çerez bırakır ve ziyaretinizi Google’a gönderir. Siz izin vermedikçe hiçbir şey yüklenmez. <0>Gizlilik politikası</0>',
    Analytics: 'Analitik',
    Allow: 'İzin ver',
    Decline: 'Reddet',
    'Cookie settings': 'Çerez ayarları',
    'Private: only you and the {0} people you shared it with can see it. Changed <0>{1}</0>.':
      'Özel: yalnızca siz ve paylaştığınız {0} kişi görebilir. <0>{1}</0> değiştirildi.',
    'Private: only you and the {0} person you shared it with can see it. Changed <0>{1}</0>.':
      'Özel: yalnızca siz ve paylaştığınız {0} kişi görebilir. <0>{1}</0> değiştirildi.',
    'Private: only you can see it. Changed <0>{0}</0>.':
      'Özel: yalnızca siz görebilirsiniz. <0>{0}</0> değiştirildi.',
    'Private: only you can see it. Changed <0>{0}</0>. <1>{1}</1>.':
      'Özel: yalnızca siz görebilirsiniz. <0>{0}</0> değiştirildi. <1>{1}</1>.',
    'Prompt by {0}': '{0} tarafından prompt',
    'Prompt Share keeps the prompts you reuse and the notes you want to keep, so you can use them from any assistant, and share them with people you choose. It stores only what you or your assistant save; it never reads your chat history.':
      'Prompt Share, yeniden kullandığınız prompt’ları ve saklamak istediğiniz notları tutar; böylece onları herhangi bir asistandan kullanabilir ve seçtiğiniz kişilerle paylaşabilirsiniz. Yalnızca sizin ya da asistanınızın kaydettiklerini saklar; sohbet geçmişinizi asla okumaz.',
    'Prompt Share keeps your prompts and the state of your conversations, so you can pick them up in Claude, ChatGPT, Gemini, Codex or any MCP client, in a new chat, or with people you invite.':
      'Prompt Share, prompt’larınızı ve konuşmalarınızın durumunu tutar; böylece onlara Claude, ChatGPT, Gemini, Codex ya da herhangi bir MCP istemcisinde, yeni bir sohbette veya davet ettiğiniz kişilerle devam edebilirsiniz.',
    'Prompt Share: test email': 'Prompt Share: deneme e-postası',
    Prompts: 'Prompt’lar',
    'Prompts other 2earl users chose to share. Copy one into your own prompts to use or change it.':
      'Diğer 2earl kullanıcılarının paylaşmayı seçtiği prompt’lar. Kullanmak ya da değiştirmek için birini kendi prompt’larınıza kopyalayın.',
    'Prompts other 2earl users shared with your address. Copy one to change it.':
      'Diğer 2earl kullanıcılarının adresinizle paylaştığı prompt’lar. Değiştirmek için birini kopyalayın.',
    'Prompts up to 32 KB, 2,000 per account. Session entries up to 64 KB, briefs up to 16 KB, 5 MB per session, 50 sessions per account, 20 members per session.':
      'Prompt’lar en fazla 32 KB, hesap başına 2.000. Oturum kayıtları en fazla 64 KB, özetler en fazla 16 KB, oturum başına 5 MB, hesap başına 50 oturum, oturum başına 20 üye.',
    Public: 'Herkese açık',
    'Public prompts': 'Herkese açık prompt’lar',
    'Public: every signed-in 2earl user can find and copy it. Changed <0>{0}</0>.':
      'Herkese açık: giriş yapmış her 2earl kullanıcısı bulabilir ve kopyalayabilir. <0>{0}</0> değiştirildi.',
    'Public: every signed-in 2earl user can find and copy it. Changed <0>{0}</0>. <1>{1}</1>.':
      'Herkese açık: giriş yapmış her 2earl kullanıcısı bulabilir ve kopyalayabilir. <0>{0}</0> değiştirildi. <1>{1}</1>.',
    Question: 'Soru',
    Questions: 'Sorular',
    'Questions, problems, or anything about your data. You can also write to <0>legal@2earl.com</0>. To report content, use <1>Report content</1>.':
      'Sorular, sorunlar ya da verilerinizle ilgili her şey. <0>legal@2earl.com</0> adresine de yazabilirsiniz. İçerik bildirmek için <1>İçerik bildir</1>’i kullanın.',
    'Read your prompts, prompts shared with you, and public prompts':
      'Prompt’larınızı, sizinle paylaşılan prompt’ları ve herkese açık prompt’ları okuma',
    Reason: 'Gerekçe',
    Reasons: 'Gerekçeler',
    'Receipt to reporter': 'Bildirene alındı onayı',
    Received: 'Alındı',
    Reference: 'Referans',
    'Release notes': 'Sürüm notları',
    Remove: 'Kaldır',
    'Remove from my list': 'Listemden kaldır',
    'Remove: hide it from everyone': 'Kaldır: herkesten gizle',
    Rename: 'Yeniden adlandır',
    'Rename a session you own': 'Sahibi olduğunuz bir oturumu yeniden adlandırın',
    Reopen: 'Yeniden aç',
    'Replace the brief without overwriting a newer one; earlier versions stay':
      'Özeti daha yeni bir sürümün üzerine yazmadan değiştirin; eski sürümler kalır',
    Reply: 'Yanıtla',
    'Reply to this email to reach a person.': 'Bir kişiye ulaşmak için bu e-postayı yanıtlayın.',
    Report: 'Bildir',
    'Report content': 'İçerik bildir',
    'Report received': 'Bildirim alındı',
    'Report {0}': 'Bildirim {0}',
    'Reports, contests and messages, oldest first. Reports need a decision without undue delay.':
      'Bildirimler, itirazlar ve mesajlar, en eskisi önce. Bildirimler gecikmeden karar gerektirir.',
    'Required by the DSA (Art. 16(5)). Send it from your own mailbox: open it in your mail app or, if nothing opens, copy it.':
      'DSA (madde 16(5)) gereği. Kendi posta kutunuzdan gönderin: e-posta uygulamanızda açın; hiçbir şey açılmazsa kopyalayın.',
    'Restore this version': 'Bu sürümü geri yükle',
    'Restoring it changes the text like this:': 'Geri yüklemek metni şöyle değiştirir:',
    'Restrict: make it private; it can’t be made public again':
      'Kısıtla: özel yap; yeniden herkese açık yapılamaz',
    'Resume a shared session': 'Paylaşılan bir oturuma devam et',
    'Reverse an earlier decision: restore the content, lift a suspension':
      'Önceki bir kararı geri al: içeriği geri getir, askıyı kaldır',
    Review: 'Gözden geçir',
    'Save a new private prompt': 'Yeni bir özel prompt kaydedin',
    'Save brief': 'Özeti kaydet',
    'Save changes': 'Değişiklikleri kaydet',
    'Save handle': 'Takma adı kaydet',
    'Save prompt': 'Prompt’u kaydet',
    'Save settings': 'Ayarları kaydet',
    'Save the prompts you reuse, with <0/> to fill in each time. Pick them from your assistant’s prompt menu, or just ask for one. Every change keeps the earlier version. Private unless you publish.':
      'Yeniden kullandığınız prompt’ları her seferinde doldurulacak <0/> ile kaydedin. Asistanınızın prompt menüsünden seçin ya da yalnızca isteyin. Her değişiklik eski sürümü saklar. Yayımlamadıkça özeldir.',
    'Save to and read your shared sessions': 'Paylaşılan oturumlarınıza kaydetme ve onları okuma',
    'Save where a conversation stands: a brief, decisions, tasks. Pick it up in another chat or another assistant with “Resume a shared session”, or with people you invite.':
      'Bir konuşmanın nerede kaldığını kaydedin: özet, kararlar, görevler. “Paylaşılan bir oturuma devam et” ile başka bir sohbette ya da başka bir asistanda veya davet ettiğiniz kişilerle devam edin.',
    Search: 'Ara',
    'Search by words; or list the newest': 'Kelimelerle arayın ya da en yenileri listeleyin',
    'Search prompts shared with you': 'Sizinle paylaşılan prompt’larda arayın',
    'Search public prompts': 'Herkese açık prompt’larda arayın',
    'Search this session': 'Bu oturumda arayın',
    'Search your prompts': 'Prompt’larınızda arayın',
    'Search: {0}': 'Arama: {0}',
    'See the examples below.': 'Aşağıdaki örneklere bakın.',
    'Send a test email': 'Deneme e-postası gönder',
    'Send it to one person you trust. Everything in this session will be visible to them, and what they write reaches your assistant.':
      'Güvendiğiniz tek bir kişiye gönderin. Bu oturumdaki her şey ona görünür olacak ve yazdıkları asistanınıza ulaşır.',
    'Send message': 'Mesajı gönder',
    'Send report': 'Bildirimi gönder',
    'Send test': 'Deneme gönder',
    'Sending to any address works.': 'Herhangi bir adrese gönderim çalışıyor.',
    'Sensitive information': 'Hassas bilgiler',
    'Sent to {0}. Sending to any address works.':
      '{0} adresine gönderildi. Herhangi bir adrese gönderim çalışıyor.',
    'Session briefs and entries: only text you, your assistant or a member you invited chose to save, encrypted, with who wrote it and when. Prompt Share never records your conversations on its own.':
      'Oturum özetleri ve kayıtları: yalnızca sizin, asistanınızın ya da davet ettiğiniz bir üyenin kaydetmeyi seçtiği metin, şifrelenmiş olarak, kimin ne zaman yazdığıyla birlikte. Prompt Share konuşmalarınızı kendiliğinden asla kaydetmez.',
    'Session text is encrypted. Nothing is saved unless you or your assistant save it. Download or delete everything from your 2earl account.':
      'Oturum metni şifrelenir. Siz ya da asistanınız kaydetmedikçe hiçbir şey kaydedilmez. Her şeyi 2earl hesabınızdan indirin ya da silin.',
    Sessions: 'Oturumlar',
    Settings: 'Ayarlar',
    Share: 'Paylaş',
    'Share with people': 'Kişilerle paylaşın',
    Shared: 'Paylaşılan',
    'Shared sessions': 'Paylaşılan oturumlar',
    'Shared with you': 'Sizinle paylaşılanlar',
    'Shared with you by {0}': '{0} tarafından sizinle paylaşıldı',
    'Shared with {0}.': '{0} ile paylaşıldı.',
    'Shorten the explanation to 10,000 characters.': 'Açıklamayı 10.000 karaktere kısaltın.',
    'Shorten the explanation.': 'Açıklamayı kısaltın.',
    'Shorten the message to 10,000 characters.': 'Mesajı 10.000 karaktere kısaltın.',
    'Shorten the name.': 'Adı kısaltın.',
    'Show entries of one kind': 'Bir türdeki kayıtları göster',
    'Show the whole text': 'Metnin tamamını göster',
    'Sign in': 'Giriş yap',
    'Sign in with 2earl': '2earl ile giriş yapın',
    'Sign out': 'Çıkış yap',
    'Sign-in asks again and again.': 'Giriş tekrar tekrar soruluyor.',
    'Sign-in didn’t complete. Start again.': 'Giriş tamamlanmadı. Yeniden başlayın.',
    'Sign-in was cancelled or not allowed.': 'Giriş iptal edildi ya da izin verilmedi.',
    'Skip to content': 'İçeriğe geç',
    'Some people keep notes about their health, beliefs or similar private matters in their prompts, skills or sessions. The law protects this kind of information specially, so Prompt Share stores it only with your explicit consent.':
      'Bazı kişiler prompt’larında, becerilerinde ya da oturumlarında sağlıkları, inançları veya benzeri özel konular hakkında notlar tutar. Hukuk bu tür bilgileri özel olarak korur; bu yüzden Prompt Share onları yalnızca açık rızanızla saklar.',
    'Something went wrong': 'Bir şeyler ters gitti',
    'Started by': 'Başlatan',
    'Statement of reasons': 'Gerekçe beyanı',
    'Stop sharing': 'Paylaşmayı durdur',
    Summaries: 'Özetler',
    Summary: 'Özet',
    'Suspend for 1 to {0} days.': '1 ile {0} gün arasında askıya alın.',
    'Suspend the author’s publishing, and restrict this content':
      'Yazarın yayımlamasını askıya al ve bu içeriği kısıtla',
    'Suspension in days': 'Gün olarak askıya alma',
    Task: 'Görev',
    'Task · done': 'Görev · tamamlandı',
    'Task · open': 'Görev · açık',
    Tasks: 'Görevler',
    'Tell us about a prompt, skill or session entry on Prompt Share that is illegal or breaks the <0>terms of use</0>. Anyone can report, with or without an account. A person reads every report.':
      'Prompt Share’de yasa dışı olan ya da <0>kullanım koşullarını</0> çiğneyen bir prompt’u, beceriyi veya oturum kaydını bize bildirin. Hesabı olsun ya da olmasın herkes bildirimde bulunabilir. Her bildirimi bir kişi okur.',
    'Tell us why, and a person will review the decision again. You can also turn to an out-of-court dispute settlement body or a court.':
      'Nedenini söyleyin; bir kişi kararı yeniden inceleyecek. Mahkeme dışı bir uyuşmazlık çözüm kuruluşuna ya da mahkemeye de başvurabilirsiniz.',
    Terms: 'Koşullar',
    'Test email': 'Deneme e-postası',
    'That handle is reserved. Choose another.': 'Bu takma ad ayrılmış. Başka birini seçin.',
    'That handle is taken. Choose another.': 'Bu takma ad alınmış. Başka birini seçin.',
    'The content': 'İçerik',
    'The decision contested': 'İtiraz edilen karar',
    'The decision was emailed to the reporter automatically, {0}.':
      'Karar bildirene otomatik olarak e-postayla gönderildi, {0}.',
    'The decision was made by a person, not by automated means. If you disagree, reply to this email.':
      'Karar otomatik yollarla değil, bir kişi tarafından verildi. Katılmıyorsanız bu e-postayı yanıtlayın.',
    'The last 20 versions of the brief, newest first.': 'Özetin son 20 sürümü, en yenisi önce.',
    'The link doesn’t point at a prompt or session entry on Prompt Share, or the content no longer exists.':
      'Bağlantı Prompt Share’deki bir prompt’u ya da oturum kaydını göstermiyor ya da içerik artık yok.',
    'The newest 10 are kept, only for you. Restoring one keeps the current text as a version too, so you can go back.':
      'En yeni 10 sürüm yalnızca sizin için saklanır. Birini geri yüklemek güncel metni de bir sürüm olarak saklar; böylece geri dönebilirsiniz.',
    'The reporter gave no email address.': 'Bildiren e-posta adresi vermedi.',
    'The text is the same as now.': 'Metin şimdikiyle aynı.',
    'The text is too long to compare line by line.':
      'Metin satır satır karşılaştırmak için fazla uzun.',
    'Their objection': 'İtirazları',
    'There is no such decision, or you can’t see it.':
      'Böyle bir karar yok ya da onu göremezsiniz.',
    'There is no such member, or you can’t see it.': 'Böyle bir üye yok ya da onu göremezsiniz.',
    'There is no such page, or you can’t see it.': 'Böyle bir sayfa yok ya da onu göremezsiniz.',
    'There is no such prompt, or you can’t see it.': 'Böyle bir prompt yok ya da onu göremezsiniz.',
    'There is no such session, or you can’t see it.':
      'Böyle bir oturum yok ya da onu göremezsiniz.',
    'There is no such share, or you can’t see it.':
      'Böyle bir paylaşım yok ya da onu göremezsiniz.',
    'They can add entries': 'Kayıt ekleyebilirler',
    'They can only read': 'Yalnızca okuyabilirler',
    'They can read and copy this prompt on promptshare.cc and through their assistant, with your handle as who shared it. They see your changes, but can’t make any. Prompt Share doesn’t email them: they find it under “Shared with you”.':
      'Bu prompt’u promptshare.cc’de ve asistanları üzerinden, paylaşan olarak takma adınızla birlikte okuyabilir ve kopyalayabilirler. Değişikliklerinizi görürler ama kendileri değişiklik yapamazlar. Prompt Share onlara e-posta göndermez: onu “Sizinle paylaşılanlar” altında bulurlar.',
    'This form must be sent from promptshare.cc.': 'Bu form promptshare.cc’den gönderilmelidir.',
    'This invitation link was used, revoked or has expired.':
      'Bu davet bağlantısı kullanılmış, iptal edilmiş ya da süresi dolmuş.',
    'This invitation link was used, revoked or has expired. Ask for a new one.':
      'Bu davet bağlantısı kullanılmış, iptal edilmiş ya da süresi dolmuş. Yenisini isteyin.',
    'This is a test from the Prompt Share moderation settings. Sending to any address works.':
      'Bu, Prompt Share moderasyon ayarlarından bir deneme. Herhangi bir adrese gönderim çalışıyor.',
    'This prompt was restricted by moderation and can’t be made public.':
      'Bu prompt moderasyon tarafından kısıtlandı ve herkese açık yapılamaz.',
    'This report’s link doesn’t point at content on Prompt Share.':
      'Bu bildirimin bağlantısı Prompt Share’deki bir içeriği göstermiyor.',
    'This session is large, so it comes in {0} files, oldest entries first. The brief is in part 1.':
      'Bu oturum büyük olduğu için {0} dosya halinde gelir, en eski kayıtlar önce. Özet 1. bölümdedir.',
    'Threat to life or safety: remove, keep as evidence, inform the police (Art. 18)':
      'Hayata veya güvenliğe yönelik tehdit: kaldır, delil olarak sakla, polise bildir (madde 18)',
    Title: 'Başlık',
    'To fill in when you use it: <0/>. Your assistant asks for these, or takes them from the conversation.':
      'Kullanırken doldurulacaklar: <0/>. Asistanınız bunları sorar ya da konuşmadan alır.',
    'Too many attempts': 'Çok fazla deneme',
    'Too many messages': 'Çok fazla mesaj',
    'Too many reports': 'Çok fazla bildirim',
    Tool: 'Araç',
    Tools: 'Araçlar',
    'Try again in a moment.': 'Biraz sonra yeniden deneyin.',
    'Use 3 to 30 lowercase letters, digits or hyphens, starting and ending with a letter or digit.':
      'Bir harf ya da rakamla başlayıp biten 3 ile 30 arasında küçük harf, rakam veya tire kullanın.',
    'Wait a minute and send it again.': 'Bir dakika bekleyip yeniden gönderin.',
    'Wait a minute and try again.': 'Bir dakika bekleyip yeniden deneyin.',
    'We received your report': 'Bildiriminizi aldık',
    'We received your report (reference {0}). A person will review it.':
      'Bildiriminizi aldık (referans {0}). Bir kişi inceleyecek.',
    'We’ll answer by email. Reference: {0}.': 'E-postayla yanıt vereceğiz. Referans: {0}.',
    'What is stored': 'Neler saklanır',
    'What it is for <0>optional</0>': 'Ne için olduğu <0>isteğe bağlı</0>',
    'What you can do': 'Neler yapabilirsiniz',
    'What your assistant can be allowed to do, by permission. Assistants ask you before tools that change something.':
      'Asistanınızın neler yapabileceği, izne göre. Asistanlar bir şeyi değiştiren araçlardan önce size sorar.',
    'Which date?': 'Hangi tarih?',
    'Which messages': 'Hangi mesajlar',
    'Why are you reporting it?': 'Neden bildiriyorsunuz?',
    'Why the decision is wrong': 'Karar neden yanlış',
    'Withdraw consent': 'Rızayı geri al',
    'Words to find': 'Aranacak kelimeler',
    'Prompt Share: write a prompt once.<0/>Use it in every assistant.':
      'Prompt Share: bir prompt’u bir kez yazın.<0/>Her asistanda kullanın.',
    'Write the brief': 'Özeti yazın',
    'Write your message.': 'Mesajınızı yazın.',
    You: 'Siz',
    'You are already a member.': 'Zaten üyesiniz.',
    'You are signed in with your 2earl account.': '2earl hesabınızla giriş yaptınız.',
    'You can add entries': 'Kayıt ekleyebilirsiniz',
    'You can also turn to an out-of-court dispute settlement body or a court.':
      'Mahkeme dışı bir uyuşmazlık çözüm kuruluşuna ya da mahkemeye de başvurabilirsiniz.',
    'You can read it': 'Okuyabilirsiniz',
    'You can read this session but not add to it.':
      'Bu oturumu okuyabilirsiniz ama ona ekleme yapamazsınız.',
    'You can read this session but not change it.':
      'Bu oturumu okuyabilirsiniz ama değiştiremezsiniz.',
    'You contested this decision. A person will review it and you’ll see the outcome here.':
      'Bu karara itiraz ettiniz. Bir kişi inceleyecek ve sonucu burada göreceksiniz.',
    'You got this email because the Prompt Share owner sent a test to this address.':
      'Bu e-postayı Prompt Share sahibi bu adrese bir deneme gönderdiği için aldınız.',
    'You got this email because this address was given in a report to Prompt Share.':
      'Bu e-postayı, bu adres Prompt Share’e yapılan bir bildirimde verildiği için aldınız.',
    'You last answered on {0}: you consented.':
      'En son {0} tarihinde yanıtladınız: rıza gösterdiniz.',
    'You last answered on {0}: you didn’t consent.':
      'En son {0} tarihinde yanıtladınız: rıza göstermediniz.',
    'Your answer doesn’t change anything else: you can use Prompt Share either way. Without consent, please don’t save such information.':
      'Yanıtınız başka hiçbir şeyi değiştirmez: Prompt Share’i her iki durumda da kullanabilirsiniz. Rıza olmadan lütfen bu tür bilgileri kaydetmeyin.',
    'Your assistant opens login.2earl.com. Sign in with Google and tick what it may do. You can change this later by connecting again.':
      'Asistanınız login.2earl.com’u açar. Google ile giriş yapın ve neler yapabileceğini işaretleyin. Bunu daha sonra yeniden bağlanarak değiştirebilirsiniz.',
    'Your data': 'Verileriniz',
    'Your email, for our decision': 'Kararımız için e-postanız',
    'Your handle': 'Takma adınız',
    'Your handle is the only thing other 2earl users see of you: as the author of your public prompts, and in shared sessions. It isn’t your name or email.':
      'Takma adınız, diğer 2earl kullanıcılarının sizden gördüğü tek şeydir: herkese açık prompt’larınızın yazarı olarak ve paylaşılan oturumlarda. Adınız ya da e-postanız değildir.',
    'Your name': 'Adınız',
    'Your prompts': 'Prompt’larınız',
    // Home: the drawn example prompt. Prompt lists: the tabs.
    'Code review': 'Kod incelemesi',
    Private: 'Özel',
    'Review this diff as a senior engineer. Look at <0/> first, and answer in <1/>.':
      'Bu diff’i kıdemli bir mühendis gibi inceleyin. Önce <0/> konusuna bakın ve <1/> yanıtlayın.',
    'Prompt lists': 'Prompt listeleri',
    'Open your prompts': 'Prompt’larınızı açın',
    'Delete this entry? This can’t be undone.': 'Bu kayıt silinsin mi? Bu geri alınamaz.',
    'You can add to it': 'Ekleme yapabilirsiniz',
    'Change your handle': 'Takma adınızı değiştirin',
    'Your prompts in the prompt menu': 'Prompt menüsündeki prompt’larınız',
    'Your prompts, as you or your assistant saved them.':
      'Prompt’larınız, siz ya da asistanınız nasıl kaydettiyse öyle.',
    'Your prompts, in every assistant': 'Prompt’larınız, her asistanda',
    'Your report to Prompt Share': 'Prompt Share’e bildiriminiz',
    'Your sessions, with what’s new': 'Oturumlarınız ve yenilikler',
    Yours: 'Sizin',
    'a 2earl user': 'bir 2earl kullanıcısı',
    'a member without a handle': 'takma adı olmayan bir üye',
    'a short name, shown in bold': 'kalın gösterilen kısa bir ad',
    'abusive text': 'taciz edici metin',
    active: 'etkin',
    'an address that isn’t yours, to test sending to anyone':
      'herkese gönderimi denemek için size ait olmayan bir adres',
    'can add entries': 'kayıt ekleyebilir',
    'can read': 'okuyabilir',
    changed: 'değiştirildi',
    'changed <0>{0}</0>': '<0>{0}</0> değiştirildi',
    'contact us': 'bize ulaşın',
    'content on Prompt Share': 'Prompt Share’deki içerik',
    'e.g. Trip planning': 'ör. Gezi planı',
    'for a suspension': 'askıya alma için',
    'for a task': 'bir görev için',
    'for illegal content, e.g. § 186 StGB': 'yasa dışı içerik için, ör. § 186 StGB',
    'for you': 'sizin için',
    'for {0}': '{0} için',
    'from the guest': 'misafirden',
    'from the member': 'üyeden',
    'from {0}': '{0} tarafından',
    'just now': 'az önce',
    optional: 'isteğe bağlı',
    'optional, e.g. Claude, GPT-5': 'isteğe bağlı, ör. Claude, GPT-5',
    'optional, separated by commas': 'isteğe bağlı, virgülle ayrılmış',
    owner: 'sahip',
    'parts that change with each use can be variables: {{topic}}, or {{tone=friendly}} with a default':
      'her kullanımda değişen kısımlar değişken olabilir: {{topic}} ya da varsayılanıyla {{tone=friendly}}',
    'privacy policy': 'gizlilik politikası',
    private: 'özel',
    public: 'herkese açık',
    removed: 'kaldırıldı',
    restricted: 'kısıtlandı',
    'terms of use': 'kullanım koşulları',
    'thank you for your report of {0}.': '{0} bildiriminiz için teşekkür ederiz.',
    'the author reads this: facts, and why they lead to the decision':
      'bunu yazar okur: olgular ve neden bu karara yol açtıkları',
    'this entry': 'bu kayıt',
    'valid until <0>{0}</0>': '<0>{0}</0> tarihine kadar geçerli',
    'we received your report of {0}.': '{0} bildiriminizi aldık.',
    'works once, for 7 days': 'bir kez, 7 gün boyunca çalışır',
    yesterday: 'dün',
    'your 2earl account': '2earl hesabınız',
    '{0} earlier version': '{0} eski sürüm',
    '{0} earlier versions': '{0} eski sürüm',
    '{0} entries': '{0} kayıt',
    '{0} entries were saved after this brief. If they change where things stand, update it.':
      'Bu özetten sonra {0} kayıt kaydedildi. İşlerin durumunu değiştiriyorlarsa özeti güncelleyin.',
    '{0} entry': '{0} kayıt',
    '{0} entry was saved after this brief. If they change where things stand, update it.':
      'Bu özetten sonra {0} kayıt kaydedildi. İşlerin durumunu değiştiriyorlarsa özeti güncelleyin.',
    '{0} found in {1} entries.': '{1} kayıtta {0} sonuç bulundu.',
    '{0} found in {1} entry.': '{1} kayıtta {0} sonuç bulundu.',
    '{0} hour ago': '{0} saat önce',
    '{0} hours ago': '{0} saat önce',
    '{0} invited you to their shared session. You can read it and add entries.':
      '{0} sizi paylaşılan oturumuna davet etti. Okuyabilir ve kayıt ekleyebilirsiniz.',
    '{0} invited you to their shared session. You can read it.':
      '{0} sizi paylaşılan oturumuna davet etti. Okuyabilirsiniz.',
    '{0} member': '{0} üye',
    '{0} members': '{0} üye',
    '{0} minute ago': '{0} dakika önce',
    '{0} minutes ago': '{0} dakika önce',
    '{0} new': '{0} yeni',
    '“Add a task to Trip planning for @bo: book the hotel.”':
      '“Trip planning oturumuna @bo için bir görev ekle: oteli ayırt.”',
    '“Create a session called Trip planning and write a brief: Lisbon, 3–7 May, budget 1,500 €.”':
      '“Trip planning adında bir oturum oluştur ve bir özet yaz: Lizbon, 3–7 Mayıs, bütçe 1.500 €.”',
    '“Find public prompts for meeting notes and copy the best one to my prompts.”':
      '“Toplantı notları için herkese açık prompt’ları bul ve en iyisini prompt’larıma kopyala.”',
    '“Not saved: this looks like a key or password.”':
      '“Kaydedilmedi: bu bir anahtar ya da parola gibi görünüyor.”',
    '“Save this as a prompt called Code review, tagged review.”':
      '“Bunu Code review adında, review etiketli bir prompt olarak kaydet.”',
    '“This app hasn’t been allowed to do this.”': '“Bu uygulamanın bunu yapmasına izin verilmedi.”',
    '“This session is full.”': '“Bu oturum dolu.”',
    '“What did we decide about flights in Trip planning?”':
      '“Trip planning’de uçuşlar hakkında ne karar vermiştik?”',
    'Why, and how to contest it: <0>moderation decisions on your account page</0>.':
      'Nedeni ve nasıl itiraz edebileceğiniz: <0>hesap sayfanızdaki moderasyon kararları</0>.',
    'Our automated check: Claude, an AI model by Anthropic, compares prompts and skills with the content rules':
      'Otomatik kontrolümüz: Anthropic’in yapay zekâ modeli Claude, prompt’ları ve becerileri içerik kurallarıyla karşılaştırır',
    'It was blocked automatically. A person has reviewed it since and agreed.':
      'Otomatik olarak engellendi. Sonrasında bir insan inceledi ve kararı onayladı.',
    'Yes. It was blocked automatically, and a person reviews it next. You can contest it now.':
      'Evet. Otomatik olarak engellendi ve sırada bir insanın incelemesi var. Şimdi itiraz edebilirsiniz.',
    'After you publish, Claude, an AI model by Anthropic, checks the text against the content rules in the background. You don’t wait for it.':
      'Yayınladıktan sonra Anthropic’in yapay zekâ modeli Claude, metni arka planda içerik kurallarına göre kontrol eder. Beklemeniz gerekmez.',
    'Prompt Share is a free MCP prompt library to save, organize and share AI prompts, SKILL.md skills and sessions across Claude, ChatGPT, Gemini and Codex.':
      'Prompt Share: Claude, ChatGPT, Gemini ve Codex için AI prompt’larını, SKILL.md becerilerini ve şifreli oturumları kaydedip paylaşan ücretsiz MCP kütüphanesi.',
    'Add Prompt Share to Claude, ChatGPT, Gemini, Codex, Cursor or VS Code in three steps: paste the MCP URL, sign in with 2earl, and use your prompts.':
      'Prompt Share’i Claude, ChatGPT, Gemini, Codex, Cursor veya VS Code’a üç adımda ekleyin: MCP adresini yapıştırın, 2earl ile giriş yapın ve prompt’larınızı kullanın.',
    'Prompt Share REST API: search, save and update prompts, download SKILL.md skills, and read or write shared sessions with a personal API token.':
      'Prompt Share REST API: kişisel API belirteciyle prompt arayın, kaydedin ve güncelleyin; SKILL.md becerilerini indirin ve paylaşılan oturumları yönetin.',
    'Public agent skills (SKILL.md) published by 2earl users: read, download, or install them in Claude Code, Cursor and other MCP agents.':
      '2earl kullanıcılarının web’de yayınladığı ajan becerileri (SKILL.md): okuyun, indirin veya Claude Code, Cursor ve diğer MCP ajanlarına kurun.',
    'Public AI prompts for Claude, ChatGPT, Gemini and Codex published by 2earl users: read or copy them into your own MCP prompt library.':
      '2earl kullanıcılarının Claude, ChatGPT, Gemini ve Codex için yayınladığı herkese açık prompt’lar: okuyun veya kendi MCP prompt kütüphanenize kopyalayın.',
    'Prompt Share works with Claude, Claude Code, ChatGPT, Codex, Gemini, Gemini CLI, Antigravity, Cursor, VS Code, Docker MCP Toolkit, and any assistant or editor that supports remote MCP servers over Streamable HTTP.':
      'Prompt Share; Claude, Claude Code, ChatGPT, Codex, Gemini, Gemini CLI, Antigravity, Cursor, VS Code, Docker MCP Toolkit ve Streamable HTTP üzerinden uzak MCP sunucularını destekleyen tüm asistan ve editörlerle çalışır.',
    'How do I move a conversation from Claude to ChatGPT or Gemini?':
      'Bir konuşmayı Claude’dan ChatGPT’ye veya Gemini’ye nasıl taşırım?',
    'Ask your current assistant to create a shared session and save a brief of where the conversation stands, along with key decisions and open tasks. Then open ChatGPT, Gemini, or another MCP client and ask it to load that session.':
      'Mevcut asistanınızdan paylaşılan bir oturum oluşturmasını ve konuşmanın nerede kaldığını, alınan kararları ve açık görevleri özet olarak kaydetmesini isteyin. Ardından ChatGPT, Gemini veya başka bir MCP istemcisini açıp bu oturumu yüklemesini isteyin.',
    'See examples': 'Örnekleri görün',
    'How is Prompt Share different from a browser extension?':
      'Prompt Share bir tarayıcı eklentisinden nasıl farklıdır?',
    'Prompt Share is a remote MCP server, not a browser extension. It works in web apps, desktop apps, terminals and editors without injecting code into browser tabs, and it never reads your chat history or page content.':
      'Prompt Share bir tarayıcı eklentisi değil, uzak bir MCP sunucusudur. Tarayıcı sekmelerine kod enjekte etmeden web uygulamalarında, masaüstü uygulamalarında, terminallerde ve editörlerde çalışır; sohbet geçmişinizi veya sayfa içeriğinizi asla okumaz.',
    'Compare Prompt Share with other tools': 'Prompt Share’i diğer araçlarla karşılaştırın',
    'How do I share prompts or sessions with my team?':
      'Prompt’ları veya oturumları ekibimle nasıl paylaşırım?',
    'Share any private prompt or skill by email with up to 20 2earl accounts, or create an invitation link for a shared session on promptshare.cc. Publishing and inviting happen only on the website, never through an assistant.':
      'Herhangi bir özel prompt veya beceriyi e-posta ile en fazla 20 2earl hesabıyla paylaşın ya da promptshare.cc’de paylaşılan bir oturum için davet bağlantısı oluşturun. Yayınlama ve davet yalnızca web sitesinden yapılır, asistan üzerinden asla yapılmaz.',
    Compare: 'Karşılaştır',
    'Compare Prompt Share with prompt extensions, Projects and local files':
      'Prompt Share’i tarayıcı eklentileri, Projeler ve yerel dosyalarla karşılaştırın',
    'Compare Prompt Share (MCP server) with browser extensions, built-in assistant Projects/GPTs, and local Markdown files for managing AI prompts, skills and sessions.':
      'Yapay zekâ prompt’larını, becerilerini ve oturumlarını yönetmek için Prompt Share’i (MCP sunucusu) tarayıcı eklentileri, yerleşik Projeler/GPT’ler ve yerel Markdown dosyalarıyla karşılaştırın.',
    'How Prompt Share compares': 'Prompt Share nasıl karşılaştırılır?',
    'There are four common ways to keep reusable AI prompts and context: a remote MCP server like Prompt Share, a browser extension, each assistant’s built-in Projects or Custom GPTs, or local Markdown files. Each fits a different workflow.':
      'Yeniden kullanılabilir yapay zekâ prompt’larını ve bağlamını saklamanın dört yaygın yolu vardır: Prompt Share gibi uzak bir MCP sunucusu, tarayıcı eklentisi, her asistanın yerleşik Projeleri/Özel GPT’leri veya yerel Markdown dosyaları. Her biri farklı bir iş akışına uygundur.',
    'Side-by-side comparison': 'Yan yana karşılaştırma',
    Capability: 'Özellik',
    'Prompt Share (MCP)': 'Prompt Share (MCP)',
    'Browser extensions': 'Tarayıcı eklentileri',
    'Built-in Projects / GPTs': 'Yerleşik Projeler / GPT’ler',
    'Local Markdown files': 'Yerel Markdown dosyaları',
    'Works across Claude, ChatGPT, Gemini, Codex, Cursor and VS Code':
      'Claude, ChatGPT, Gemini, Codex, Cursor ve VS Code arasında çalışır',
    'Yes, one library': 'Evet, tek kütüphane',
    'Web tabs only': 'Yalnızca web sekmeleri',
    'Locked to one vendor': 'Tek sağlayıcıya bağlı',
    'Manual copy-paste or local editor only': 'Elle kopyala-yapıştır veya yalnızca yerel editör',
    'No browser extension or page injection': 'Tarayıcı eklentisi veya sayfa enjeksiyonu yok',
    Yes: 'Evet',
    'Carry conversation state across assistants': 'Konuşma durumunu asistanlar arasında taşır',
    'Yes, encrypted shared sessions': 'Evet, şifreli paylaşılan oturumlar',
    'Within one vendor only': 'Yalnızca tek sağlayıcı içinde',
    'Manual summaries': 'Elle özetleme',
    'Prompt variables (<0/>) and version history': 'Prompt değişkenleri (<0/>) ve sürüm geçmişi',
    'Yes, 50 versions kept': 'Evet, 50 sürüm saklanır',
    'Varies by extension': 'Eklentiye göre değişir',
    'No built-in variables': 'Yerleşik değişken yok',
    'With Git': 'Git ile',
    'Agent skills (<0/>)': 'Ajan becerileri (<0/>)',
    'Yes, downloadable and installable': 'Evet, indirilebilir ve kurulabilir',
    'Local folder only': 'Yalnızca yerel klasör',
    'Share privately by email or publish on the web':
      'E-postayla özel paylaşım veya web’de yayınlama',
    'Yes, up to 20 people or public URL': 'Evet, 20 kişiye kadar veya herkese açık adres',
    'Usually paid team plan': 'Genellikle ücretli ekip planı',
    'Limited to same platform': 'Aynı platformla sınırlı',
    'Via Git or file sharing': 'Git veya dosya paylaşımıyla',
    'REST API for scripts and automation': 'Betikler ve otomasyon için REST API',
    'Yes, with scoped personal tokens': 'Evet, kapsamlı kişisel belirteçlerle',
    Rarely: 'Nadiren',
    'Local filesystem': 'Yerel dosya sistemi',
    Price: 'Fiyat',
    'Free ($0/month)': 'Ücretsiz (ayda $0)',
    'Freemium / paid': 'Freemium / ücretli',
    'Included with assistant plan': 'Asistan planına dahil',
    Free: 'Ücretsiz',
    'When to choose Prompt Share': 'Ne zaman Prompt Share seçilmeli?',
    'You switch between Claude, ChatGPT, Gemini, Codex, Cursor, or VS Code and want one prompt and skill library everywhere.':
      'Claude, ChatGPT, Gemini, Codex, Cursor veya VS Code arasında geçiş yapıyorsanız ve her yerde tek bir prompt ve beceri kütüphanesi istiyorsanız.',
    'You want to hand off a conversation’s brief, decisions, and open tasks from one chat or assistant to another, or collaborate with invited people.':
      'Bir konuşmanın özetini, kararlarını ve açık görevlerini bir sohbetten veya asistandan diğerine aktarmak ya da davet ettiğiniz kişilerle birlikte çalışmak istiyorsanız.',
    'You prefer not to grant a browser extension permission to read your tabs and chat history.':
      'Bir tarayıcı eklentisine sekmelerinizi ve sohbet geçmişinizi okuma izni vermek istemiyorsanız.',
    'When another tool fits better': 'Ne zaman başka bir araç daha uygundur?',
    '<0>Built-in Projects, Custom GPTs, or Gems:</0> best if you use only one AI provider and need large uploaded reference files attached to every turn.':
      '<0>Yerleşik Projeler, Özel GPT’ler veya Gem’ler:</0> yalnızca tek bir yapay zekâ sağlayıcısı kullanıyorsanız ve her turda büyük başvuru dosyalarının ekli kalması gerekiyorsa en iyisidir.',
    '<0>Local Markdown files in Git:</0> best if your prompts live strictly inside one repository and should go through code review with the codebase.':
      '<0>Git’te yerel Markdown dosyaları:</0> prompt’larınız yalnızca tek bir depoda yaşıyorsa ve kod tabanıyla birlikte kod incelemesinden geçmesi gerekiyorsa en iyisidir.',
    '<0>Browser extensions:</0> useful if you only work in web chat tabs that do not yet support remote MCP servers.':
      '<0>Tarayıcı eklentileri:</0> yalnızca uzak MCP sunucularını henüz desteklemeyen web sohbet sekmelerinde çalışıyorsanız yararlıdır.',
    'Pricing and limits (Markdown)': 'Fiyatlandırma ve sınırlar (Markdown)',
    'Connect Prompt Share to Claude on the web (claude.ai) or in the Claude desktop app as a custom MCP connector over Streamable HTTP.':
      'Prompt Share’i web’deki Claude’a (claude.ai) veya Claude masaüstü uygulamasına Streamable HTTP üzerinden özel bir MCP bağlayıcısı olarak bağlayın.',
    'Claude shows your 50 newest prompts and “Resume a shared session” directly in the prompt menu, and asks before running tools that change your data.':
      'Claude, en yeni 50 prompt’unuzu ve “Paylaşılan bir oturuma devam et” seçeneğini doğrudan prompt menüsünde gösterir ve verilerinizi değiştiren araçları çalıştırmadan önce size sorar.',
    'Add Prompt Share to Claude Code in your terminal so your coding agent can read prompts, install SKILL.md files, and resume shared sessions.':
      'Kodlama ajanınızın prompt’ları okuyabilmesi, SKILL.md dosyalarını kurabilmesi ve paylaşılan oturumlara devam edebilmesi için Prompt Share’i terminaldeki Claude Code’a ekleyin.',
    'You can also install Prompt Share’s self-hosted plugin marketplace, or ask Claude Code to fetch any saved skill and write it to ~/.claude/skills/.':
      'Prompt Share’in kendi barındırdığı eklenti pazar yerini de kurabilir veya Claude Code’dan kayıtlı bir beceriyi alıp ~/.claude/skills/ altına yazmasını isteyebilirsiniz.',
    'Connect Prompt Share to ChatGPT as a remote OAuth MCP app so you can reuse prompts and continue sessions started in Claude, Gemini, or Codex.':
      'Prompt’ları yeniden kullanmak ve Claude, Gemini veya Codex’te başlayan oturumlara devam etmek için Prompt Share’i ChatGPT’ye uzak bir OAuth MCP uygulaması olarak bağlayın.',
    'ChatGPT uses dynamic client registration (OAuth 2.1 with PKCE) against login.2earl.com with no client secret required.':
      'ChatGPT, istemci sırrı gerektirmeden login.2earl.com üzerinden dinamik istemci kaydı (PKCE ile OAuth 2.1) kullanır.',
    'Connect Prompt Share to OpenAI Codex from the command line to share reusable prompts, coding skills, and session briefs across terminal and web assistants.':
      'Terminal ve web asistanları arasında yeniden kullanılabilir prompt’ları, kodlama becerilerini ve oturum özetlerini paylaşmak için Prompt Share’i komut satırından OpenAI Codex’e bağlayın.',
    'After running codex mcp login promptshare, Codex refreshes your OAuth token automatically and exposes all 33 Prompt Share tools.':
      'codex mcp login promptshare komutunu çalıştırdıktan sonra Codex, OAuth belirtecinizi otomatik olarak yeniler ve tüm 33 Prompt Share aracını kullanılabilir kılar.',
    'Install Prompt Share in Gemini CLI either as a one-command extension or as a standard Streamable HTTP MCP server.':
      'Prompt Share’i Gemini CLI’ye tek komutluk bir uzantı olarak veya standart bir Streamable HTTP MCP sunucusu olarak kurun.',
    'The Gemini CLI extension configures the remote MCP endpoint automatically and stays up to date with new Prompt Share releases.':
      'Gemini CLI uzantısı uzak MCP uç noktasını otomatik olarak yapılandırır ve yeni Prompt Share sürümleriyle güncel kalır.',
    'Add Prompt Share as a custom connected app in the Gemini web app to access your prompts, skills, and shared conversation sessions.':
      'Prompt’larınıza, becerilerinize ve paylaşılan konuşma oturumlarınıza erişmek için Prompt Share’i Gemini web uygulamasına özel bağlı uygulama olarak ekleyin.',
    'Mention “Prompt Share” in your message when you want Gemini to call your prompt library or load a shared session.':
      'Gemini’nin prompt kütüphanenizi çağırmasını veya paylaşılan bir oturumu yüklemesini istediğinizde mesajınızda “Prompt Share” adını geçirin.',
    'Configure Prompt Share in Antigravity via mcp_config.json or the Antigravity plugin CLI to share prompts, skills, and session state across agents.':
      'Ajanlar arasında prompt, beceri ve oturum durumunu paylaşmak için Prompt Share’i Antigravity’de mcp_config.json veya eklenti CLI ile yapılandırın.',
    'You can also install the full Antigravity plugin with agy plugin install https://github.com/2earl/promptshare-plugin.':
      'Tam Antigravity eklentisini agy plugin install https://github.com/2earl/promptshare-plugin komutuyla da kurabilirsiniz.',
    'Add Prompt Share to Cursor as a remote Streamable HTTP MCP server so your coding agent shares the same prompts, skills, and session briefs as Claude or ChatGPT.':
      'Kodlama ajanınızın Claude veya ChatGPT ile aynı prompt’ları, becerileri ve oturum özetlerini paylaşması için Prompt Share’i Cursor’a uzak Streamable HTTP MCP sunucusu olarak ekleyin.',
    'Add this under <0/> in <1/> (or <2/> for every project), then sign in when Cursor prompts you:':
      'Bunu <1/> içindeki <0/> altına (veya tüm projeler için <2/> dosyasına) ekleyin, ardından Cursor istediğinde giriş yapın:',
    'Cursor supports remote MCP servers with OAuth 2.1 out of the box, or you can route it through Docker MCP Toolkit.':
      'Cursor, OAuth 2.1 ile uzak MCP sunucularını doğrudan destekler; isterseniz Docker MCP Toolkit üzerinden de bağlayabilirsiniz.',
    'Connect Prompt Share to VS Code and GitHub Copilot Chat using a workspace or user mcp.json file over Streamable HTTP.':
      'Çalışma alanı veya kullanıcı mcp.json dosyasıyla Streamable HTTP üzerinden Prompt Share’i VS Code ve GitHub Copilot Chat’e bağlayın.',
    'Add this under <0/> in <1/> (or your user <2/>), then start the server and sign in:':
      'Bunu <1/> içindeki <0/> altına (veya kullanıcı <2/> dosyanıza) ekleyin, ardından sunucuyu başlatıp giriş yapın:',
    'VS Code’s built-in MCP support handles OAuth 2.1 discovery automatically and exposes Prompt Share’s tools and prompts inside Copilot Chat.':
      'VS Code’un yerleşik MCP desteği OAuth 2.1 keşfini otomatik olarak yapar ve Prompt Share’in araçlarını ve prompt’larını Copilot Chat içinde sunar.',
    'Load Prompt Share from the Official MCP Registry into Docker Desktop’s MCP Toolkit and connect it to Cursor or other local clients through one profile.':
      'Prompt Share’i Resmi MCP Kayıt Defteri’nden Docker Desktop MCP Toolkit’e yükleyin ve tek bir profil üzerinden Cursor veya diğer yerel istemcilere bağlayın.',
    'Docker MCP Toolkit pins the registry version in your local catalog and manages the OAuth token centrally for every connected client.':
      'Docker MCP Toolkit kayıt defteri sürümünü yerel kataloğunuzda sabitler ve bağlı her istemci için OAuth belirtecini merkezi olarak yönetir.',
    'Open Connectors in Claude': 'Claude’da Bağlayıcıları açın',
    'Use your prompts and sessions': 'Prompt’larınızı ve oturumlarınızı kullanın',
    'Register the MCP server': 'MCP sunucusunu kaydedin',
    'Authenticate with 2earl': '2earl ile kimlik doğrulayın',
    'Install skills and run prompts': 'Becerileri kurun ve prompt’ları çalıştırın',
    'Enable developer mode and create an app': 'Geliştirici modunu açın ve uygulama oluşturun',
    'Call Prompt Share in chat': 'Sohbette Prompt Share’i çağırın',
    'Add the MCP server': 'MCP sunucusunu ekleyin',
    'Sign in with OAuth': 'OAuth ile giriş yapın',
    'Use prompts and sessions in Codex': 'Codex’te prompt’ları ve oturumları kullanın',
    'Install the extension or add the URL': 'Uzantıyı kurun veya adresi ekleyin',
    'Reuse prompts and sessions': 'Prompt’ları ve oturumları yeniden kullanın',
    'Add a custom app in Gemini': 'Gemini’de özel uygulama ekleyin',
    'Ask Gemini to use Prompt Share': 'Gemini’den Prompt Share’i kullanmasını isteyin',
    'Add Prompt Share to mcp_config.json': 'Prompt Share’i mcp_config.json’a ekleyin',
    'Use prompts, skills and sessions': 'Prompt’ları, becerileri ve oturumları kullanın',
    'Add Prompt Share to mcp.json': 'Prompt Share’i mcp.json’a ekleyin',
    'Use your library in Cursor': 'Kütüphanenizi Cursor’da kullanın',
    'Add Prompt Share to .vscode/mcp.json': 'Prompt Share’i .vscode/mcp.json’a ekleyin',
    'Start the server and sign in': 'Sunucuyu başlatın ve giriş yapın',
    'Use Prompt Share in Copilot Chat': 'Prompt Share’i Copilot Chat’te kullanın',
    'Create a Docker MCP catalog': 'Docker MCP kataloğu oluşturun',
    'Create a profile and authorize OAuth': 'Profil oluşturun ve OAuth yetkilendirin',
    'Connect your client': 'İstemcinizi bağlayın',
    'On claude.ai or in the Claude desktop app, open Settings, go to Connectors, choose Add custom connector, and paste {0}.':
      'claude.ai üzerinde veya Claude masaüstü uygulamasında Ayarlar’ı açın, Bağlayıcılar’a gidin, Özel bağlayıcı ekle’yi seçin ve {0} adresini yapıştırın.',
    'Approve the OAuth sign-in on login.2earl.com and choose which permissions Claude may use.':
      'login.2earl.com üzerinde OAuth girişini onaylayın ve Claude’un hangi izinleri kullanabileceğini seçin.',
    'Pick a saved prompt from Claude’s prompt menu or ask Claude to save a prompt, skill, or shared session.':
      'Claude’un prompt menüsünden kayıtlı bir prompt seçin ya da Claude’dan bir prompt, beceri veya paylaşılan oturum kaydetmesini isteyin.',
    'Run claude mcp add --transport http promptshare {0} in your terminal.':
      'Terminalinizde claude mcp add --transport http promptshare {0} komutunu çalıştırın.',
    'Run /mcp in Claude Code to open login.2earl.com, sign in, and grant read, write, or session permissions.':
      'login.2earl.com’u açmak, giriş yapmak ve okuma, yazma veya oturum izinlerini vermek için Claude Code’da /mcp çalıştırın.',
    'Ask Claude Code to search your prompts, install a SKILL.md skill, or load a shared session.':
      'Claude Code’dan prompt’larınızı aramasını, bir SKILL.md becerisi kurmasını veya paylaşılan bir oturumu yüklemesini isteyin.',
    'In ChatGPT settings, turn on developer mode, create a custom app with {0}, and choose OAuth.':
      'ChatGPT ayarlarında geliştirici modunu açın, {0} adresiyle özel bir uygulama oluşturun ve OAuth seçin.',
    'Complete OAuth sign-in on login.2earl.com and tick the permissions you want ChatGPT to have.':
      'login.2earl.com üzerinde OAuth girişini tamamlayın ve ChatGPT’ye vermek istediğiniz izinleri işaretleyin.',
    'Ask ChatGPT to find a saved prompt, fill in its variables, or load a shared session.':
      'ChatGPT’den kayıtlı bir prompt bulmasını, değişkenlerini doldurmasını veya paylaşılan bir oturumu yüklemesini isteyin.',
    'Run codex mcp add promptshare --url {0} in your terminal.':
      'Terminalinizde codex mcp add promptshare --url {0} komutunu çalıştırın.',
    'Run codex mcp login promptshare and approve permissions on login.2earl.com.':
      'codex mcp login promptshare komutunu çalıştırın ve login.2earl.com üzerinde izinleri onaylayın.',
    'Ask Codex to load a prompt, save a SKILL.md skill, or update a shared session brief.':
      'Codex’ten bir prompt yüklemesini, bir SKILL.md becerisi kaydetmesini veya paylaşılan bir oturum özetini güncellemesini isteyin.',
    'Run gemini extensions install https://github.com/2earl/promptshare-plugin or gemini mcp add --transport http promptshare {0}.':
      'gemini extensions install https://github.com/2earl/promptshare-plugin veya gemini mcp add --transport http promptshare {0} komutunu çalıştırın.',
    'Approve the OAuth flow on login.2earl.com when Gemini CLI connects to Prompt Share.':
      'Gemini CLI, Prompt Share’e bağlandığında login.2earl.com üzerindeki OAuth akışını onaylayın.',
    'Ask Gemini CLI to find a prompt, copy a public skill, or resume a shared session.':
      'Gemini CLI’den bir prompt bulmasını, herkese açık bir beceriyi kopyalamasını veya paylaşılan bir oturuma devam etmesini isteyin.',
    'On gemini.google.com, open Settings, choose Connected Apps, select Add a custom app, and paste {0}.':
      'gemini.google.com üzerinde Ayarlar’ı açın, Bağlı Uygulamalar’ı seçin, Özel uygulama ekle’ye tıklayın ve {0} adresini yapıştırın.',
    'Approve the OAuth permissions on login.2earl.com to connect your 2earl account.':
      '2earl hesabınızı bağlamak için login.2earl.com üzerindeki OAuth izinlerini onaylayın.',
    'Ask “Prompt Share, find my code review prompt” or “Prompt Share, load my session”.':
      '“Prompt Share, kod inceleme prompt’umu bul” veya “Prompt Share, oturumumu yükle” diye sorun.',
    'Add "promptshare": { "serverUrl": "{0}" } under mcpServers in mcp_config.json.':
      'mcp_config.json içindeki mcpServers altına "promptshare": { "serverUrl": "{0}" } ekleyin.',
    'Click Authenticate next to promptshare and approve the scopes on login.2earl.com.':
      'promptshare yanındaki Authenticate seçeneğine tıklayın ve login.2earl.com üzerinde izinleri onaylayın.',
    'Ask Antigravity to retrieve a prompt, save a skill, or resume a shared session.':
      'Antigravity’den bir prompt getirmesini, bir beceri kaydetmesini veya paylaşılan bir oturuma devam etmesini isteyin.',
    'Add "promptshare": { "url": "{0}" } under mcpServers in .cursor/mcp.json or ~/.cursor/mcp.json.':
      '.cursor/mcp.json veya ~/.cursor/mcp.json içindeki mcpServers altına "promptshare": { "url": "{0}" } ekleyin.',
    'Open Cursor’s MCP settings, trigger OAuth sign-in on login.2earl.com, and select the permissions you want.':
      'Cursor’ın MCP ayarlarını açın, login.2earl.com üzerinde OAuth girişini başlatın ve istediğiniz izinleri seçin.',
    'Ask Cursor’s agent to search your prompts, follow a saved skill, or load a shared session.':
      'Cursor ajanından prompt’larınızı aramasını, kayıtlı bir beceriyi uygulamasını veya paylaşılan bir oturumu yüklemesini isteyin.',
    'Add "promptshare": { "type": "http", "url": "{0}" } under servers in .vscode/mcp.json.':
      '.vscode/mcp.json içindeki servers altına "promptshare": { "type": "http", "url": "{0}" } ekleyin.',
    'Click Start above the server entry in VS Code and approve OAuth access on login.2earl.com.':
      'VS Code’da sunucu kaydının üzerindeki Start düğmesine tıklayın ve login.2earl.com üzerinde OAuth erişimini onaylayın.',
    'Switch Copilot Chat to Agent mode and ask it to find a prompt, read a skill, or load a shared session.':
      'Copilot Chat’i Ajan moduna geçirin ve bir prompt bulmasını, bir beceri okumasını veya paylaşılan bir oturumu yüklemesini isteyin.',
    'Run docker mcp catalog create promptshare:latest --title "Prompt Share" --server https://registry.modelcontextprotocol.io/v0/servers/io.github.2earl%2Fpromptshare.':
      'docker mcp catalog create promptshare:latest --title "Prompt Share" --server https://registry.modelcontextprotocol.io/v0/servers/io.github.2earl%2Fpromptshare komutunu çalıştırın.',
    'Run docker mcp profile create --name promptshare --server catalog://promptshare:latest/io-github-2earl-promptshare, then docker mcp oauth authorize io-github-2earl-promptshare.':
      'docker mcp profile create --name promptshare --server catalog://promptshare:latest/io-github-2earl-promptshare, ardından docker mcp oauth authorize io-github-2earl-promptshare komutunu çalıştırın.',
    'Run docker mcp client connect cursor --profile promptshare (or your preferred client) to expose Prompt Share.':
      'Prompt Share’i bağlamak için docker mcp client connect cursor --profile promptshare (veya tercih ettiğiniz istemci) komutunu çalıştırın.',
    // Changelog and feedback board (docs/DESIGN.md §9e).
    Changelog: 'Değişiklikler',
    Feedback: 'Geri bildirim',
    'Changelog · Prompt Share': 'Değişiklikler · Prompt Share',
    'Feedback · Prompt Share': 'Geri bildirim · Prompt Share',
    'What’s new': 'Yenilikler',
    'What changed in Prompt Share, the MCP server for reusable AI prompts, skills and shared sessions: new features and improvements, newest first.':
      'Yeniden kullanılabilir yapay zekâ prompt’ları, becerileri ve paylaşılan oturumlar için MCP sunucusu Prompt Share’de neler değişti: yeni özellikler ve iyileştirmeler, en yenisi önce.',
    'feedback board': 'geri bildirim panosu',
    'Every change you can notice, newest first. Ideas for what comes next are on the <0>feedback board</0>.':
      'Fark edebileceğiniz her değişiklik, en yenisi önce. Sırada ne olacağına dair fikirler <0>geri bildirim panosunda</0>.',
    'Search by meaning, a changelog and a feedback board':
      'Anlama göre arama, değişiklik günlüğü ve geri bildirim panosu',
    'Search finds prompts and skills by what they mean, not only by the words in them: “help me write a cover letter” finds a prompt called “Job application letter”. It works in English, Turkish and many other languages, on the website, in assistants and in the API.':
      'Arama, prompt’ları ve becerileri yalnızca içerdikleri kelimelere göre değil, anlamlarına göre de bulur: “ön yazı yazmama yardım et” araması “İş başvuru mektubu” adlı bir prompt’u bulur. İngilizce, Türkçe ve birçok başka dilde; web sitesinde, asistanlarda ve API’de çalışır.',
    'This changelog: every change people can notice, newest first.':
      'Bu değişiklik günlüğü: kullanıcıların fark edebileceği her değişiklik, en yenisi önce.',
    'A public feedback board: post ideas and problems, vote for the ones you want, and see what is planned, started and done.':
      'Herkese açık bir geri bildirim panosu: fikir ve sorunları paylaşın, istediklerinize oy verin; neyin planlandığını, başladığını ve tamamlandığını görün.',
    'A new look, and Claude checks what is published':
      'Yeni görünüm ve yayımlananları Claude denetliyor',
    'A new look: prompt variables you can fill in on the page, prompts and skills as cards, a tab for each assistant, and a light, dark or automatic theme.':
      'Yeni görünüm: sayfada doldurabileceğiniz prompt değişkenleri, kart olarak prompt’lar ve beceriler, her asistan için bir sekme ve açık, koyu veya otomatik tema.',
    'Claude, an AI model by Anthropic, checks public prompts and skills against the content rules in the background. Publishing doesn’t wait for it.':
      'Anthropic’in yapay zekâ modeli Claude, herkese açık prompt’ları ve becerileri arka planda içerik kurallarına göre denetler. Yayımlama bunu beklemez.',
    'A page that compares Prompt Share with browser extensions, built-in Projects and local files.':
      'Prompt Share’i tarayıcı eklentileri, yerleşik Projeler ve yerel dosyalarla karşılaştıran bir sayfa.',
    'A guide for adding Prompt Share to Docker MCP Toolkit.':
      'Prompt Share’i Docker MCP Toolkit’e eklemek için bir rehber.',
    'Prompt Share is listed in the official MCP Registry and on Glama.':
      'Prompt Share resmî MCP Registry’de ve Glama’da listeleniyor.',
    'Prompt Share is listed on the LobeHub MCP Marketplace.':
      'Prompt Share, LobeHub MCP Marketplace’te listeleniyor.',
    'A walkthrough video for connecting ChatGPT, and an app bundle for OpenAI.':
      'ChatGPT’yi bağlamak için adım adım bir video ve OpenAI için bir uygulama paketi.',
    'Skills, three levels of visibility and the REST API':
      'Beceriler, üç görünürlük düzeyi ve REST API',
    'Skills: save SKILL.md files, install them in Claude Code or any agent that reads them, share them and publish them.':
      'Beceriler: SKILL.md dosyalarını kaydedin, Claude Code’a veya bunları okuyan herhangi bir ajana kurun, paylaşın ve yayımlayın.',
    'Prompts and skills can be private, public for 2earl users, or public on the web.':
      'Prompt’lar ve beceriler özel, 2earl kullanıcılarına açık ya da web’de herkese açık olabilir.',
    'A REST API with personal tokens, for scripts and automation.':
      'Betikler ve otomasyon için kişisel anahtarlarla bir REST API.',
    'A guide for each assistant: Claude, Claude Code, ChatGPT, Codex, Gemini, Gemini CLI, Antigravity, Cursor and VS Code.':
      'Her asistan için bir rehber: Claude, Claude Code, ChatGPT, Codex, Gemini, Gemini CLI, Antigravity, Cursor ve VS Code.',
    'Earlier versions of skills are kept, as for prompts.':
      'Prompt’larda olduğu gibi becerilerin önceki sürümleri de saklanır.',
    Turkish: 'Türkçe',
    'The website in Turkish. It follows your 2earl account’s language.':
      'Web sitesi Türkçe. 2earl hesabınızın dilini izler.',
    'Prompt Share starts': 'Prompt Share başlıyor',
    'Save prompts from any assistant and use them in every other one, with {{variables}} and earlier versions.':
      'Prompt’ları herhangi bir asistandan kaydedin ve diğer hepsinde kullanın; {{değişkenler}} ve önceki sürümlerle.',
    'Shared sessions: hand a conversation’s brief, decisions and open tasks to another chat, assistant or person.':
      'Paylaşılan oturumlar: bir konuşmanın özetini, kararlarını ve açık görevlerini başka bir sohbete, asistana veya kişiye aktarın.',
    'Share a private prompt with people by email.':
      'Özel bir prompt’u e-postayla kişilerle paylaşın.',
    'The website at promptshare.cc, with reports and statements of reasons for moderation.':
      'promptshare.cc web sitesi; moderasyon için bildirimler ve gerekçe açıklamalarıyla.',
    changelog: 'değişiklik günlüğünde',
    'Ideas and problems from people who use Prompt Share. Vote for what you want most; we answer here and say what is planned, started and done. What shipped is in the <0>changelog</0>.':
      'Prompt Share kullananlardan fikirler ve sorunlar. En çok istediğinize oy verin; burada yanıtlıyor, neyin planlandığını, başladığını ve tamamlandığını söylüyoruz. Yayına girenler <0>değişiklik günlüğünde</0>.',
    'Sign in to post and vote': 'Paylaşmak ve oy vermek için giriş yapın',
    'Sign in to vote': 'Oy vermek için giriş yapın',
    Order: 'Sıralama',
    'Most votes': 'En çok oy',
    Newest: 'En yeni',
    Status: 'Durum',
    Planned: 'Planlandı',
    Started: 'Başladı',
    Done: 'Tamamlandı',
    Declined: 'Reddedildi',
    Hidden: 'Gizlendi',
    answered: 'yanıtlandı',
    'someone without a handle': 'kullanıcı adı olmayan biri',
    '1 vote': '1 oy',
    '{0} votes': '{0} oy',
    'Take back your vote': 'Oyunuzu geri alın',
    'Vote for this': 'Buna oy verin',
    'Nothing posted yet. Be the first.': 'Henüz bir şey paylaşılmadı. İlk siz olun.',
    'Nothing here with this status.': 'Bu durumda bir şey yok.',
    'Something illegal or against the terms? <0>Report it</0>.':
      'Yasa dışı ya da koşullara aykırı bir şey mi var? <0>Bildirin</0>.',
    'Post an idea or problem': 'Bir fikir veya sorun paylaşın',
    'Details <0>optional</0>': 'Ayrıntılar <0>isteğe bağlı</0>',
    'Everyone can read what you post, with your handle. Look for an existing post first and vote for it instead.':
      'Paylaştıklarınızı herkes kullanıcı adınızla birlikte okuyabilir. Önce mevcut bir gönderi arayın ve varsa ona oy verin.',
    Post: 'Paylaş',
    'Posted. Your vote is on it already.': 'Paylaşıldı. Oyunuz zaten üzerinde.',
    'Your post is deleted.': 'Gönderiniz silindi.',
    'Answer from Prompt Share': 'Prompt Share’in yanıtı',
    'An admin hid this post. Only you and admins can see it.':
      'Bir yönetici bu gönderiyi gizledi. Yalnızca siz ve yöneticiler görebilir.',
    'Delete your post': 'Gönderinizi silin',
    'Report this post': 'Bu gönderiyi bildirin',
    'Answer as an admin': 'Yönetici olarak yanıtlayın',
    'Answer <0>shown under the post; empty removes it</0>':
      'Yanıt <0>gönderinin altında gösterilir; boş bırakmak kaldırır</0>',
    Save: 'Kaydet',
    'Show it again': 'Yeniden göster',
    'Hide it (spam or abuse)': 'Gizle (spam veya kötüye kullanım)',
    'The answer is too long.': 'Yanıt çok uzun.',
    'This post is closed and takes no votes.': 'Bu gönderi kapandı ve oy almıyor.',
    'Too many posts. Wait a minute and try again.':
      'Çok fazla gönderi. Bir dakika bekleyip yeniden deneyin.',
    'Give your idea or problem a short title.': 'Fikrinize veya sorununuza kısa bir başlık verin.',
    'The title can be at most {0} characters.': 'Başlık en fazla {0} karakter olabilir.',
    'The details can be at most {0} characters.': 'Ayrıntılar en fazla {0} karakter olabilir.',
    'You posted {0} times in the last 24 hours. Vote for existing posts, or try again tomorrow.':
      'Son 24 saatte {0} kez paylaştınız. Mevcut gönderilere oy verin ya da yarın yeniden deneyin.',
    'That post doesn’t exist.': 'Böyle bir gönderi yok.',
    'There is no such post, or you can’t see it.': 'Böyle bir gönderi yok ya da onu göremezsiniz.',
  },
};
