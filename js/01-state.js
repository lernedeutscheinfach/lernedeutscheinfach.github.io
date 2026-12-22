
    // =========================================================================
    // 1. STORAGE KEYS, LIMITS & SAMPLE GERMAN TEXTS
    // =========================================================================
    const LIMITS = {
      MAX_TEXTS: 100,
      MAX_CHARS_PER_TEXT: 25000,
      MAX_SAVED_WORDS: 5000,
      MAX_HW_HISTORY: 20,
      MAX_HW_IMAGES: 5
    };

    const KEYS = {
      TEXTS: 'lte_texts_v1',
      ACTIVE_TEXT: 'lte_active_text_v1',
      SAVED_WORDS: 'lte_saved_words_v1',
      AI_CACHE: 'lte_ai_cache_v1',
      GEMINI_KEY: 'lte_gemini_key_v1',
      AI_USAGE: 'lte_ai_usage_v1',
      DEVICE_UID: 'lte_device_uid_v1',
      ANALYTICS: 'lte_analytics_v1',
      ACTIVE_TEXT_UPDATED_AT: 'lte_active_text_updated_at_v1',
      DELETED_TEXT_IDS: 'lte_deleted_text_ids_v1',
      DELETED_WORD_IDS: 'lte_deleted_word_ids_v1',
      ACCOUNT_OWNER_UID: 'lte_account_owner_uid_v1',
      GEMINI_MODELS_CACHE: 'lte_gemini_models_cache_v1',
      HW_HISTORY: 'lte_hw_history_v1',
      HW_HISTORY_UPDATED_AT: 'lte_hw_history_updated_at_v1'
    };

    const BUILTIN_LEXICON = {
      'jedes': { baseForm: 'jeder, jede, jedes', article: '', partOfSpeech: 'ნაცვალსახელი', rektion: '', georgianMeaning: 'ყოველი', grammarNote: '„jedes Jahr“ — ბრალდებითი ბრუნვა (Akkusativ der Zeit) დროის აღსანიშნავად.' },
      'jahr': { baseForm: 'das Jahr (Pl. -e)', article: 'das', partOfSpeech: 'არსებითი სახელი', rektion: '', georgianMeaning: 'წელი', grammarNote: 'საშუალო სქესი (das Jahr). დროის აღმნიშვნელი გამოთქმა ბრალდებით ბრუნვაში.' },
      'sterben': { baseForm: 'sterben (starb, ist gestorben)', article: '', partOfSpeech: 'ზმნა მართვით', rektion: 'sterben an + Dativ', georgianMeaning: 'დაღუპვა, სიკვდილი (რაიმეთი)', companionSurface: ['an'], grammarNote: 'ზმნის მართვა: sterben an + Dativ (სიკვდილი რაიმე მიზეზით/დაავადებით). ძლიერი ზმნა (e → i/a/o).' },
      'an': { baseForm: 'an (+ Dativ / Akkusativ)', article: '', partOfSpeech: 'წინდებული', rektion: 'sterben an + Dativ', georgianMeaning: '-ით, -გან (მიზეზი)', companionSurface: ['sterben'], grammarNote: 'აქ იმართება ზმნით „sterben an + Dativ“ — ზედოზირებით დაღუპვა.' },
      'in': { baseForm: 'in (+ Dativ / Akkusativ)', article: '', partOfSpeech: 'წინდებული', rektion: 'in + Dativ (ადგილი)', georgianMeaning: '-ში', grammarNote: 'კითხვაზე „სად?“ (Wo?) წინდებული „in“ მოითხოვს მიცემით ბრუნვას (Dativ).' },
      'deutschland': { baseForm: 'Deutschland (das)', article: 'das', partOfSpeech: 'საკუთარი სახელი', rektion: '', georgianMeaning: 'გერმანია', grammarNote: 'ქვეყნების უმეტესობა გერმანულში უარტიკლოდ იხმარება.' },
      'viele': { baseForm: 'viel (Pl. viele)', article: '', partOfSpeech: 'განუსაზღვრელი ნაცვალსახელი', rektion: '', georgianMeaning: 'ბევრი', grammarNote: 'მრავლობითი რიცხვი, სახელობითი ბრუნვა (Nominativ Plural).' },
      'jugendliche': { baseForm: 'der/die Jugendliche (Pl. -n)', article: 'die', partOfSpeech: 'სუბსტანტივირებული ზედსართავი', rektion: '', georgianMeaning: 'ახალგაზრდები, მოზარდები', grammarNote: 'ზედსართავიდან ნაწარმოები არსებითი სახელი. უარტიკლო მრავლობითში იბრუნვის როგორც ძლიერი ზედსართავი (-e).' },
      'jugendlichen': { baseForm: 'der/die Jugendliche (Pl. -n)', article: 'die', partOfSpeech: 'სუბსტანტივირებული ზედსართავი', rektion: '', georgianMeaning: 'ახალგაზრდები / ახალგაზრდებს', grammarNote: 'განსაზღვრული არტიკლის („die“) შემდეგ მრავლობით რიცხვში დაირთავს დაბოლოებას -n.' },
      'überdosis': { baseForm: 'die Überdosis (Pl. -dosen)', article: 'die', partOfSpeech: 'არსებითი სახელი', rektion: 'an + Dativ', georgianMeaning: 'ზედოზირება', grammarNote: 'მდედრობითი სქესი (die Überdosis). დგას მიცემით ბრუნვაში (Dativ) წინდებულ „an“-ის შემდეგ.' },
      'heroin': { baseForm: 'das Heroin (Sg.)', article: 'das', partOfSpeech: 'არსებითი სახელი', rektion: '', georgianMeaning: 'ჰეროინი', grammarNote: 'ნივთიერების სახელი — გამოიყენება მხოლოდ მხოლობით რიცხვში, უარტიკლოდ.' },
      'besonders': { baseForm: 'besonders', article: '', partOfSpeech: 'ზმნიზედა', rektion: '', georgianMeaning: 'განსაკუთრებით', grammarNote: 'ზმნიზედა (Adverb), აძლიერებს მომდევნო ადგილის გარემოებას.' },
      'großstädten': { baseForm: 'die Großstadt (Pl. -städte)', article: 'die', partOfSpeech: 'არსებითი სახელი', rektion: 'in + Dativ', georgianMeaning: 'დიდი ქალაქები (დიდ ქალაქებში)', grammarNote: 'მრავლობითი რიცხვის მიცემითი ბრუნვა (Dativ Plural) — ემატება დაბოლოება -n.' },
      'wie': { baseForm: 'wie', article: '', partOfSpeech: 'კავშირი', rektion: '', georgianMeaning: 'როგორიცაა, მაგალითად', grammarNote: 'შედარებითი/ჩამოთვლითი კავშირი.' },
      'berlin': { baseForm: 'Berlin', article: '', partOfSpeech: 'საკუთარი სახელი', rektion: '', georgianMeaning: 'ბერლინი', grammarNote: 'ქალაქის სახელი.' },
      'hamburg': { baseForm: 'Hamburg', article: '', partOfSpeech: 'საკუთარი სახელი', rektion: '', georgianMeaning: 'ჰამბურგი', grammarNote: 'ქალაქის სახელი.' },
      'oder': { baseForm: 'oder', article: '', partOfSpeech: 'კავშირი', rektion: '', georgianMeaning: 'ან', grammarNote: 'მაერთებელი კავშირი — წინადადების წყობას არ ცვლის.' },
      'köln': { baseForm: 'Köln', article: '', partOfSpeech: 'საკუთარი სახელი', rektion: '', georgianMeaning: 'კიოლნი', grammarNote: 'ქალაქის სახელი.' },
      'kann': { baseForm: 'können (konnte, gekonnt)', article: '', partOfSpeech: 'მოდალური ზმნა', rektion: '+ Infinitiv', georgianMeaning: 'შეუძლია (შესაძლებელია)', companionSurface: ['kaufen'], grammarNote: 'მოდალური ზმნა „können“ მე-2 ადგილზეა, ხოლო მთავარი ზმნა („kaufen“) ინფინიტივის ფორმით წინადადების ბოლოშია.' },
      'man': { baseForm: 'man', article: '', partOfSpeech: 'განუსაზღვრელი ნაცვალსახელი', rektion: '', georgianMeaning: 'ადამიანი, შეიძლება (ზოგადი პირი)', grammarNote: 'იხმარება მხოლოდ სახელობით ბრუნვაში და ზმნას ითანხმებს მე-3 პირის მხოლობით რიცხვში.' },
      'diskotheken': { baseForm: 'die Diskothek (Pl. -en)', article: 'die', partOfSpeech: 'არსებითი სახელი', rektion: 'in + Dativ', georgianMeaning: 'დისკოთეკები (დისკოთეკებში)', grammarNote: 'მრავლობითი რიცხვი, მიცემითი ბრუნვა (Dativ Plural).' },
      'cafés': { baseForm: 'das Café (Pl. -s)', article: 'das', partOfSpeech: 'არსებითი სახელი', rektion: 'in + Dativ', georgianMeaning: 'კაფეები (კაფეებში)', grammarNote: 'მრავლობითი რიცხვი, მიცემითი ბრუნვა (Dativ Plural).' },
      'der': { baseForm: 'der / die / das', article: '', partOfSpeech: 'განსაზღვრული არტიკლი', rektion: '', georgianMeaning: '(განსაზღვრული არტიკლი)', grammarNote: 'მდედრობითი სქესის მიცემითი ბრუნვა (in der U-Bahn) ან მამრობითი სქესის სახელობითი ბრუნვა.' },
      'u-bahn': { baseForm: 'die U-Bahn (Pl. -en)', article: 'die', partOfSpeech: 'არსებითი სახელი', rektion: 'in + Dativ', georgianMeaning: 'მეტრო', grammarNote: 'შემოკლება სიტყვისგან Untergrundbahn. „in der U-Bahn“ — მიცემითი ბრუნვა (Dativ).' },
      'und': { baseForm: 'und', article: '', partOfSpeech: 'კავშირი', rektion: '', georgianMeaning: 'და', grammarNote: 'მაერთებელი კავშირი (ნულოვანი პოზიცია).' },
      'sogar': { baseForm: 'sogar', article: '', partOfSpeech: 'ნაწილაკი / ზმნიზედა', rektion: '', georgianMeaning: 'კიდეც, თვით ...-ც კი', grammarNote: 'გამაძლიერებელი ნაწილაკი.' },
      'auf': { baseForm: 'auf (+ Dativ / Akkusativ)', article: '', partOfSpeech: 'წინდებული', rektion: 'auf + Dativ (ადგილი)', georgianMeaning: '-ზე', grammarNote: '„auf den Schulhöfen“ — ღია სივრცის/ეზოს აღნიშვნისას გამოიყენება „auf“ + Dativ.' },
      'den': { baseForm: 'der / die / das', article: '', partOfSpeech: 'განსაზღვრული არტიკლი', rektion: '', georgianMeaning: '(განსაზღვრული არტიკლი)', grammarNote: 'მრავლობითი რიცხვის მიცემითი ბრუნვა (Dativ Plural) ან მამრობითი სქესის ბრალდებითი ბრუნვა.' },
      'schulhöfen': { baseForm: 'der Schulhof (Pl. -höfe)', article: 'der', partOfSpeech: 'არსებითი სახელი', rektion: 'auf + Dativ', georgianMeaning: 'სკოლის ეზოები (სკოლის ეზოებში)', grammarNote: 'მრავლობითი რიცხვის მიცემითი ბრუნვა (Dativ Plural): die Schulhöfe → auf den Schulhöfen (+ -n).' },
      'kaufen': { baseForm: 'kaufen (kaufte, gekauft)', article: '', partOfSpeech: 'ზმნა', rektion: '+ Akkusativ', georgianMeaning: 'ყიდვა', companionSurface: ['kann'], grammarNote: 'ინფინიტივი წინადადების ბოლოში მოდალურ ზმნასთან („kann“) ერთად.' },
      'es': { baseForm: 'es', article: '', partOfSpeech: 'ნაცვალსახელი', rektion: 'es gibt + Akkusativ', georgianMeaning: 'ის / უპირო ნაცვალსახელი', companionSurface: ['gibt'], grammarNote: '„es gibt“ — მყარი კონსტრუქცია („არსებობს, არის“), მოითხოვს ბრალდებით ბრუნვას (Akkusativ).' },
      'gibt': { baseForm: 'es gibt (+ Akkusativ)', article: '', partOfSpeech: 'ზმნა', rektion: 'es gibt + Akkusativ', georgianMeaning: 'არსებობს, არის', companionSurface: ['es'], grammarNote: '„es gibt + Akkusativ“: unterschiedlichen Ursachen დგას ბრალდებით ბრუნვაში.' },
      'unterschiedliche': { baseForm: 'unterschiedlich', article: '', partOfSpeech: 'ზედსართავი სახელი', rektion: '', georgianMeaning: 'განსხვავებული, სხვადასხვა', grammarNote: 'ძლიერი ბრუნება უარტიკლო მრავლობითში (Akkusativ Plural: -e).' },
      'ursachen': { baseForm: 'die Ursache (Pl. -n)', article: 'die', partOfSpeech: 'არსებითი სახელი', rektion: '', georgianMeaning: 'მიზეზები', grammarNote: 'მდედრობითი სქესი (die Ursache). აქ დგას ბრალდებით ბრუნვაში (Akkusativ Plural).' },
      'die': { baseForm: 'der / die / das', article: '', partOfSpeech: 'არტიკლი / მიმართებითი ნაცვალსახელი', rektion: '', georgianMeaning: 'რომლებიც / (არტიკლი)', grammarNote: 'დამოკიდებული წინადადების დასაწყისში მიმართებითი ნაცვალსახელია („რომლებიც“) და ზმნას ბოლოში გადაიტანს.' },
      'zum': { baseForm: 'zu + dem = zum', article: '', partOfSpeech: 'წინდებული + არტიკლი', rektion: 'führen zu + Dativ', georgianMeaning: '-კენ, -მდე (მიზეზი/შედეგი)', companionSurface: ['führen'], grammarNote: 'შერწყმული ფორმა: zu + dem (Dativ Neutrum: das Heroin).' },
      'führen': { baseForm: 'führen (führte, geführt)', article: '', partOfSpeech: 'ზმნა მართვით', rektion: 'führen zu + Dativ', georgianMeaning: 'მიყვანა, გამოწვევა', companionSurface: ['zum', 'können'], grammarNote: 'ზმნის მართვა: führen zu + Dativ (რაიმემდე მიყვანა).' },
      'können': { baseForm: 'können (konnte, gekonnt)', article: '', partOfSpeech: 'მოდალური ზმნა', rektion: '+ Infinitiv', georgianMeaning: 'შეუძლიათ', grammarNote: 'დამოკიდებულ წინადადებაში („die ... führen können“) უღლებადი ზმნა სულ ბოლოში დგას.' },
      'haben': { baseForm: 'haben (hatte, gehabt)', article: '', partOfSpeech: 'ზმნა', rektion: '+ Akkusativ', georgianMeaning: 'აქვთ', grammarNote: 'აწმყო დრო (Präsens), მე-3 პირის მრავლობითი რიცხვი.' },
      'probleme': { baseForm: 'das Problem (Pl. -e)', article: 'das', partOfSpeech: 'არსებითი სახელი', rektion: 'Probleme haben mit + Dativ', georgianMeaning: 'პრობლემები', companionSurface: ['mit'], grammarNote: 'მყარი შესიტყვება: Probleme haben mit + Dativ (პრობლემების ქონა ვინმესთან/რაიმესთან).' },
      'mit': { baseForm: 'mit (+ Dativ)', article: '', partOfSpeech: 'წინდებული', rektion: 'mit + Dativ', georgianMeaning: '-თან', grammarNote: 'წინდებული „mit“ ყოველთვის მოითხოვს მიცემით ბრუნვას (Dativ).' },
      'ihren': { baseForm: 'ihr / ihre / ihr', article: '', partOfSpeech: 'კუთვნილებითი ნაცვალსახელი', rektion: '', georgianMeaning: 'მათი (თავიანთ)', grammarNote: 'მიცემითი ბრუნვა მრავლობით რიცხვში (mit ihren Eltern).' },
      'eltern': { baseForm: 'die Eltern (Pl.)', article: 'die', partOfSpeech: 'არსებითი სახელი', rektion: 'mit + Dativ', georgianMeaning: 'მშობლები', grammarNote: 'იხმარება მხოლოდ მრავლობით რიცხვში (Pluraletantum).' },
      'schule': { baseForm: 'die Schule (Pl. -n)', article: 'die', partOfSpeech: 'არსებითი სახელი', rektion: 'in + Dativ', georgianMeaning: 'სკოლა', grammarNote: '„in der Schule“ — მიცემითი ბრუნვა (Dativ Femininum).' },
      'keine': { baseForm: 'kein / keine / kein', article: '', partOfSpeech: 'უარყოფითი არტიკლი', rektion: '', georgianMeaning: 'არცერთი, არა (უარყოფა)', grammarNote: 'არსებითი სახელის („die Lehrstelle“) უარყოფა ბრალდებით ბრუნვაში (Akkusativ Femininum).' },
      'lehrstelle': { baseForm: 'die Lehrstelle (Pl. -n)', article: 'die', partOfSpeech: 'არსებითი სახელი', rektion: '', georgianMeaning: 'სასწავლო/პროფესიული პრაქტიკის ადგილი', grammarNote: 'გერმანულ დუალურ განათლებაში პროფესიული სწავლების ადგილი (Ausbildungsplatz).' },
      'finden': { baseForm: 'finden (fand, gefunden)', article: '', partOfSpeech: 'ზმნა', rektion: '+ Akkusativ', georgianMeaning: 'პოვნა', companionSurface: ['können'], grammarNote: 'ინფინიტივი წინადადების ბოლოში მოდალურ ზმნასთან ერთად.' },
      'was': { baseForm: 'was', article: '', partOfSpeech: 'კითხვითი ნაცვალსახელი', rektion: '', georgianMeaning: 'რა', grammarNote: 'კითხვითი სიტყვა წინადადების პირველ პოზიციაზე.' },
      'gegen': { baseForm: 'gegen (+ Akkusativ)', article: '', partOfSpeech: 'წინდებული', rektion: 'gegen + Akkusativ', georgianMeaning: 'წინააღმდეგ', grammarNote: 'წინდებული „gegen“ ყოველთვის მოითხოვს ბრალდებით ბრუნვას (Akkusativ).' },
      'das': { baseForm: 'der / die / das', article: '', partOfSpeech: 'განსაზღვრული არტიკლი', rektion: '', georgianMeaning: '(განსაზღვრული არტიკლი)', grammarNote: 'საშუალო სქესის სახელობითი ან ბრალდებითი ბრუნვა.' },
      'rauschgiftproblem': { baseForm: 'das Rauschgiftproblem (Pl. -e)', article: 'das', partOfSpeech: 'რთული არსებითი სახელი', rektion: 'gegen + Akkusativ', georgianMeaning: 'ნარკოტიკების პრობლემა', grammarNote: 'კომპოზიტი: das Rauschgift (ნარკოტიკი) + das Problem (პრობლემა).' },
      'tun': { baseForm: 'tun (tat, getan)', article: '', partOfSpeech: 'ზმნა', rektion: 'etwas tun gegen + Akkusativ', georgianMeaning: 'გაკეთება, მოქმედება', companionSurface: ['kann', 'gegen'], grammarNote: '„etwas gegen + Akkusativ tun“ — რაიმეს გაკეთება რაიმეს წინააღმდეგ.' },
      'rauschgifthändler': { baseForm: 'der Rauschgifthändler (Pl. -)', article: 'der', partOfSpeech: 'რთული არსებითი სახელი', rektion: '', georgianMeaning: 'ნარკომოვაჭრეები', grammarNote: 'მამრობითი სქესი; მრავლობით რიცხვში ფორმა არ იცვლება (die Rauschgifthändler).' },
      'sich': { baseForm: 'sich', article: '', partOfSpeech: 'უკუქცევითი ნაცვალსახელი', rektion: 'sich organisieren', georgianMeaning: 'თავს (უკუქცევითი ნაწილაკი)', companionSurface: ['organisiert'], grammarNote: 'უკუქცევითი ზმნის ნაწილი: sich organisieren (ორგანიზება).' },
      'perfekt': { baseForm: 'perfekt', article: '', partOfSpeech: 'ზედსართავი / ზმნიზედა', rektion: '', georgianMeaning: 'იდეალურად, სრულყოფილად', grammarNote: 'გარემოებითი განსაზღვრება.' },
      'organisiert': { baseForm: 'sich organisieren (organisierte, organisiert)', article: '', partOfSpeech: 'უკუქცევითი ზმნა', rektion: 'sich organisieren', georgianMeaning: 'ორგანიზება გაუწიეს (მოეწყვნენ)', companionSurface: ['haben', 'sich'], grammarNote: 'Perfekt (წარსული სასაუბრო დრო): haben + Partizip II („organisiert“). -ieren სუფიქსიან ზმნებს ge- არ ემატება.' },
      'sie': { baseForm: 'sie', article: '', partOfSpeech: 'პირის ნაცვალსახელი', rektion: '', georgianMeaning: 'ისინი', grammarNote: 'მე-3 პირის მრავლობითი რიცხვი.' },
      'versuchen': { baseForm: 'versuchen (versuchte, versucht)', article: '', partOfSpeech: 'ზმნა', rektion: '+ zu + Infinitiv', georgianMeaning: 'ცდილობენ', companionSurface: ['zu', 'finden'], grammarNote: 'ზმნა „versuchen“ მოითხოვს ინფინიტიურ კონსტრუქციას „zu + Infinitiv“ (zu finden).' },
      'immer': { baseForm: 'immer', article: '', partOfSpeech: 'ზმნიზედა', rektion: '', georgianMeaning: 'ყოველთვის, სულ', grammarNote: 'დროის ზმნიზედა.' },
      'neue': { baseForm: 'neu', article: '', partOfSpeech: 'ზედსართავი სახელი', rektion: '', georgianMeaning: 'ახალი', grammarNote: 'Akkusativ Plural უარტიკლო არსებით სახელთან („neue Kunden“).' },
      'kunden': { baseForm: 'der Kunde (Pl. -n)', article: 'der', partOfSpeech: 'არსებითი სახელი', rektion: '', georgianMeaning: 'კლიენტები, მომხმარებლები', grammarNote: 'სუსტი ბრუნების არსებითი სახელი (n-Deklination).' },
      'zu': { baseForm: 'zu', article: '', partOfSpeech: 'ინფინიტივის ნაწილაკი / წინდებული', rektion: '', georgianMeaning: '(ინფინიტივის ნაწილაკი)', grammarNote: 'ინფინიტივის წინ მდგომი ნაწილაკი („zu finden“, „zu erfüllen“, „zu übernehmen“, „zu bewältigen“).' },
      'fällt': { baseForm: 'leicht·fallen (fiel leicht, ist leichtgefallen)', article: '', partOfSpeech: 'თავსართმოცილებადი ზმნა', rektion: 'jmdm. (Dativ) leicht·fallen', georgianMeaning: 'უადვილდებათ (ადვილად გამოსდით)', companionSurface: ['ihnen', 'leicht'], grammarNote: 'თავსართმოცილებადი ზმნა „leicht·fallen“ + Dativ („ihnen“ — მათ უადვილდებათ).' },
      'ihnen': { baseForm: 'sie (Dativ: ihnen)', article: '', partOfSpeech: 'პირის ნაცვალსახელი', rektion: 'Dativ Plural', georgianMeaning: 'მათ', grammarNote: 'მე-3 პირის მრავლობითი რიცხვის მიცემითი ბრუნვა (Dativ).' },
      'leicht': { baseForm: 'leicht·fallen', article: '', partOfSpeech: 'მოცილებული ნაწილი', rektion: 'jmdm. leicht·fallen', georgianMeaning: 'ადვილად (ზმნის „leicht·fallen“ ნაწილი)', companionSurface: ['fällt', 'ihnen'], grammarNote: 'წინადადების ბოლოს გადატანილი ნაწილი ზმნისა „leicht·fallen“ (უადვილდება).' },
      'drogen': { baseForm: 'die Droge (Pl. -n)', article: 'die', partOfSpeech: 'არსებითი სახელი', rektion: '', georgianMeaning: 'ნარკოტიკები', grammarNote: 'მრავლობითი რიცხვი, ბრალდებითი ბრუნვა (Akkusativ Plural).' },
      'ausprobieren': { baseForm: 'aus·probieren (probierte aus, ausprobiert)', article: '', partOfSpeech: 'თავსართმოცილებადი ზმნა', rektion: '+ Akkusativ', georgianMeaning: 'გასინჯვა, გამოცდა', companionSurface: ['möchten'], grammarNote: 'თავსართმოცილებადი ზმნა („aus-“). მოდალურ ზმნასთან („möchten“) ინფინიტივი ერთად იწერება.' },
      'möchten': { baseForm: 'möchten (Konjunktiv II von mögen)', article: '', partOfSpeech: 'მოდალური ზმნა', rektion: '+ Infinitiv', georgianMeaning: 'სურთ, უნდათ', companionSurface: ['ausprobieren'], grammarNote: 'მოდალური ზმნა დამოკიდებული წინადადების ბოლოში.' },
      'von': { baseForm: 'von (+ Dativ)', article: '', partOfSpeech: 'წინდებული', rektion: 'Passiv + von + Dativ', georgianMeaning: '-ის მიერ', companionSurface: ['wurden', 'durchgeführt'], grammarNote: 'ვნებით გვარში (Passiv) მოქმედი სუბიექტი გადმოიცემა წინდებულით „von + Dativ“ (პოლიციის მიერ).' },
      'polizei': { baseForm: 'die Polizei (Sg.)', article: 'die', partOfSpeech: 'არსებითი სახელი', rektion: 'von + Dativ', georgianMeaning: 'პოლიცია', grammarNote: 'მიცემითი ბრუნვა (von der Polizei).' },
      'wurden': { baseForm: 'werden (wurde, ist geworden)', article: '', partOfSpeech: 'დამხმარე ზმნა (Passiv)', rektion: 'Vorgangspassiv Präteritum', georgianMeaning: 'იქნა (ვნებითი გვარის დამხმარე ზმნა)', companionSurface: ['durchgeführt'], grammarNote: 'წარსული თხრობითი დროის ვნებითი გვარი (Präteritum Passiv): wurden + Partizip II („durchgeführt“).' },
      'kontrollen': { baseForm: 'die Kontrolle (Pl. -n)', article: 'die', partOfSpeech: 'არსებითი სახელი', rektion: '', georgianMeaning: 'შემოწმებები, რეიდები', grammarNote: 'ვნებითი გვარის წინადადების სუბიექტი (Nominativ Plural).' },
      'u-bahnhöfen': { baseForm: 'der U-Bahnhof (Pl. -höfe)', article: 'der', partOfSpeech: 'არსებითი სახელი', rektion: 'in + Dativ', georgianMeaning: 'მეტროსადგურები (მეტროსადგურებში)', grammarNote: 'Dativ Plural: die U-Bahnhöfe → in U-Bahnhöfen.' },
      'durchgeführt': { baseForm: 'durch·führen (führte durch, durchgeführt)', article: '', partOfSpeech: 'თავსართმოცილებადი ზმნა (Partizip II)', rektion: '+ Akkusativ', georgianMeaning: 'ჩატარებული (ჩატარდა)', companionSurface: ['wurden'], grammarNote: 'თავსართმოცილებადი ზმნის მიმღეობა II (Partizip II): durch- + ge- + führt.' },
      'diese': { baseForm: 'dieser / diese / dieses', article: '', partOfSpeech: 'ჩვენებითი ნაცვალსახელი', rektion: '', georgianMeaning: 'ეს (მრავლობითი)', grammarNote: 'ჩვენებითი ნაცვალსახელი (Nominativ Plural).' },
      'brachten': { baseForm: 'bringen (brachte, gebracht)', article: '', partOfSpeech: 'ზმნა', rektion: '+ Akkusativ', georgianMeaning: 'მოიტანეს, გამოიღეს', grammarNote: 'შერეული ტიპის ზმნა წარსულ თხრობით დროში (Präteritum: bringen → brachte).' },
      'aber': { baseForm: 'aber', article: '', partOfSpeech: 'კავშირი', rektion: '', georgianMeaning: 'მაგრამ, თუმცა', grammarNote: 'მაპირისპირებელი კავშირი.' },
      'nicht': { baseForm: 'nicht', article: '', partOfSpeech: 'უარყოფითი ნაწილაკი', rektion: '', georgianMeaning: 'არ', grammarNote: 'წინადადების წევრის („den erwünschten Erfolg“) უარყოფა.' },
      'erwünschten': { baseForm: 'erwünscht', article: '', partOfSpeech: 'ზედსართავი სახელი', rektion: '', georgianMeaning: 'სასურველი', grammarNote: 'სუსტი ბრუნება განსაზღვრული არტიკლის („den“) შემდეგ: Akkusativ Maskulinum (-en).' },
      'erfolg': { baseForm: 'der Erfolg (Pl. -e)', article: 'der', partOfSpeech: 'არსებითი სახელი', rektion: '', georgianMeaning: 'წარმატება, შედეგი', grammarNote: 'მამრობითი სქესი, ბრალდებითი ბრუნვა (den erwünschten Erfolg).' },
      'wurde': { baseForm: 'werden (wurde, ist geworden)', article: '', partOfSpeech: 'დამხმარე ზმნა (Passiv)', rektion: 'Vorgangspassiv Präteritum', georgianMeaning: 'იქნა (დაიწყო)', companionSurface: ['begonnen'], grammarNote: 'უპირო ვნებითი გვარი (unpersönliches Passiv): wurde + Partizip II („begonnen“).' },
      'dabei': { baseForm: 'dabei', article: '', partOfSpeech: 'ნაცვალსახელოვანი ზმნიზედა', rektion: '', georgianMeaning: 'ამასთანავე, ამ საქმეში', grammarNote: 'Pronominaladverb (da + bei).' },
      'aufklärungsarbeit': { baseForm: 'die Aufklärungsarbeit (Sg.)', article: 'die', partOfSpeech: 'რთული არსებითი სახელი', rektion: 'mit + Dativ', georgianMeaning: 'საგანმანათლებლო / განმარტებითი მუშაობა', grammarNote: 'კომპოზიტი: die Aufklärung (განმარტება/განათლება) + die Arbeit (მუშაობა). დგას მიცემით ბრუნვაში (mit + Dativ).' },
      'begonnen': { baseForm: 'beginnen (begann, begonnen)', article: '', partOfSpeech: 'ზმნა (Partizip II)', rektion: 'beginnen mit + Dativ', georgianMeaning: 'დაწყებული (დაიწყო)', companionSurface: ['wurde', 'mit'], grammarNote: 'ძლიერი ზმნის Partizip II („begonnen“). მართვა: beginnen mit + Dativ.' },
      'auch': { baseForm: 'auch', article: '', partOfSpeech: 'ნაწილაკი / ზმნიზედა', rektion: '', georgianMeaning: '-ც, აგრეთვე', grammarNote: 'გამაძლიერებელი ნაწილაკი.' },
      'medien': { baseForm: 'das Medium (Pl. Medien)', article: 'das', partOfSpeech: 'არსებითი სახელი', rektion: '', georgianMeaning: 'მედია, მასმედია', grammarNote: 'იხმარება მრავლობით რიცხვში (die Medien).' },
      'helfen': { baseForm: 'helfen (half, geholfen)', article: '', partOfSpeech: 'ზმნა მართვით', rektion: 'helfen + Dativ (bei + Dativ)', georgianMeaning: 'ეხმარებიან', companionSurface: ['dabei'], grammarNote: 'ზმნა „helfen“ ყოველთვის მოითხოვს მიცემით ბრუნვას (Dativ).' },
      'läuft': { baseForm: 'laufen (lief, ist gelaufen)', article: '', partOfSpeech: 'ზმნა', rektion: '', georgianMeaning: 'გადის (ეთერში)', grammarNote: 'ძლიერი ზმნა ხმოვნის ცვლილებით აწმყო დროში: a → ä (er/es läuft).' },
      'im': { baseForm: 'in + dem = im', article: '', partOfSpeech: 'წინდებული + არტიკლი', rektion: 'in + Dativ', georgianMeaning: '-ში (ტელევიზიით)', grammarNote: 'შერწყმული ფორმა: in + dem (der Fernseher → im Fernseher).' },
      'fernseher': { baseForm: 'der Fernseher (Pl. -)', article: 'der', partOfSpeech: 'არსებითი სახელი', rektion: 'in + Dativ', georgianMeaning: 'ტელევიზორი (ტელევიზია)', grammarNote: 'მამრობითი სქესი, მიცემითი ბრუნვა (im Fernseher).' },
      'ein': { baseForm: 'ein / eine / ein', article: '', partOfSpeech: 'განუსაზღვრელი არტიკლი', rektion: '', georgianMeaning: '(განუსაზღვრელი არტიკლი)', grammarNote: 'მამრობითი ან საშუალო სქესის სახელობითი ბრუნვა.' },
      'kurzer': { baseForm: 'kurz', article: '', partOfSpeech: 'ზედსართავი სახელი', rektion: '', georgianMeaning: 'მოკლე', grammarNote: 'განუსაზღვრელი არტიკლის („ein“) შემდეგ მამრობით სქესში დაირთავს -er დაბოლოებას (ein kurzer Spot).' },
      'spot': { baseForm: 'der Spot (Pl. -s)', article: 'der', partOfSpeech: 'არსებითი სახელი', rektion: '', georgianMeaning: 'სარეკლამო/სოციალური ვიდეორგოლი', grammarNote: 'მამრობითი სქესი, სახელობითი ბრუნვა.' },
      'titel': { baseForm: 'der Titel (Pl. -)', article: 'der', partOfSpeech: 'არსებითი სახელი', rektion: 'mit + Dativ', georgianMeaning: 'სათაური', grammarNote: '„mit dem Titel“ — მიცემითი ბრუნვა (Dativ Maskulinum).' },
      'dem': { baseForm: 'der / die / das', article: '', partOfSpeech: 'განსაზღვრული არტიკლი', rektion: '', georgianMeaning: '(განსაზღვრული არტიკლი)', grammarNote: 'მამრობითი ან საშუალო სქესის მიცემითი ბრუნვა (Dativ).' },
      'nein': { baseForm: 'nein', article: '', partOfSpeech: 'ნაწილაკი', rektion: '', georgianMeaning: 'არა', grammarNote: 'უარყოფითი პასუხის ნაწილაკი.' },
      'danke': { baseForm: 'danke', article: '', partOfSpeech: 'შორისდებული', rektion: '', georgianMeaning: 'მადლობა', grammarNote: 'თავაზიანი უარის ფორმულა: „nein danke“ (არა, გმადლობთ).' },
      'manchmal': { baseForm: 'manchmal', article: '', partOfSpeech: 'ზმნიზედა', rektion: '', georgianMeaning: 'ზოგჯერ, ხანდახან', grammarNote: 'სიხშირის ზმნიზედა.' },
      'unterstützen': { baseForm: 'unterstützen (unterstützte, unterstützt)', article: '', partOfSpeech: 'ზმნა', rektion: '+ Akkusativ', georgianMeaning: 'მხარს უჭერენ', grammarNote: 'განუყოფელი თავსართი „unter-“ (მახვილი ფუძეზეა, Partizip II-ში ge- არ ემატება).' },
      'prominente': { baseForm: 'der/die Prominente (Pl. -n)', article: 'die', partOfSpeech: 'სუბსტანტივირებული ზედსართავი', rektion: '', georgianMeaning: 'ცნობილი ადამიანები (სახეები)', grammarNote: 'უარტიკლო მრავლობითი რიცხვი, სახელობითი ბრუნვა.' },
      'indem': { baseForm: 'indem', article: '', partOfSpeech: 'კავშირი', rektion: 'Nebensatz (მოდალური)', georgianMeaning: 'იმით, რომ', grammarNote: 'დაქვემდებარებული კავშირი — გვიჩვენებს გზას/მეთოდს და უღლებად ზმნას („aussprechen“) წინადადების ბოლოში აყენებს.' },
      'öffentlich': { baseForm: 'öffentlich', article: '', partOfSpeech: 'ზედსართავი / ზმნიზედა', rektion: '', georgianMeaning: 'საჯაროდ', grammarNote: 'ზმნიზედური გამოყენება.' },
      'gebrauch': { baseForm: 'der Gebrauch (Sg.)', article: 'der', partOfSpeech: 'არსებითი სახელი', rektion: 'gegen + Akkusativ', georgianMeaning: 'მოხმარება, გამოყენება', grammarNote: 'მამრობითი სქესი, ბრალდებითი ბრუნვა (gegen den Gebrauch).' },
      'aussprechen': { baseForm: 'sich aus·sprechen (sprach aus, ausgesprochen)', article: '', partOfSpeech: 'თავსართმოცილებადი უკუქცევითი ზმნა', rektion: 'sich aus·sprechen gegen + Akkusativ', georgianMeaning: 'აზრის გამოთქმა (წინააღმდეგ გამოსვლა)', companionSurface: ['sich', 'gegen'], grammarNote: 'მართვა: sich aus·sprechen gegen + Akkusativ (რაიმეს წინააღმდეგ საჯაროდ გამოსვლა). დამოკიდებულ წინადადებაში („indem“) თავსართი ზმნასთან ერთად იწერება.' },
      'bei': { baseForm: 'bei (+ Dativ)', article: '', partOfSpeech: 'წინდებული', rektion: 'bei + Dativ', georgianMeaning: '-თან, შემთხვევაში', grammarNote: 'წინდებული „bei“ ყოველთვის მოითხოვს მიცემით ბრუნვას (Dativ).' },
      'süchtigen': { baseForm: 'süchtig', article: '', partOfSpeech: 'ზედსართავი სახელი', rektion: 'süchtig nach + Dativ', georgianMeaning: 'დამოკიდებული (ნარკოდამოკიდებული)', grammarNote: 'მიცემითი ბრუნვა მრავლობით რიცხვში (bei süchtigen Jugendlichen).' },
      'nutzt': { baseForm: 'nutzen / nützen (nutzte, genutzt)', article: '', partOfSpeech: 'ზმნა', rektion: 'jmdm. (Dativ) nutzen', georgianMeaning: 'სარგებელი მოაქვს, ჭრის', grammarNote: '„nutzt nichts mehr“ — აღარანაირი სარგებელი აღარ მოაქვს.' },
      'nichts': { baseForm: 'nichts', article: '', partOfSpeech: 'განუსაზღვრელი ნაცვალსახელი', rektion: '', georgianMeaning: 'არაფერი', grammarNote: 'უცვლელი უარყოფითი ნაცვალსახელი.' },
      'mehr': { baseForm: 'nicht/nichts mehr', article: '', partOfSpeech: 'ზმნიზედა', rektion: '', georgianMeaning: 'მეტი, აღარ', grammarNote: '„nichts mehr“ — აღარაფერი.' },
      'eine': { baseForm: 'ein / eine / ein', article: '', partOfSpeech: 'განუსაზღვრელი არტიკლი', rektion: '', georgianMeaning: '(განუსაზღვრელი არტიკლი)', grammarNote: 'მდედრობითი სქესის სახელობითი ან ბრალდებითი ბრუნვა.' },
      'mögliche': { baseForm: 'möglich', article: '', partOfSpeech: 'ზედსართავი სახელი', rektion: '', georgianMeaning: 'შესაძლო', grammarNote: 'Nominativ Femininum განუსაზღვრელი არტიკლის შემდეგ (eine mögliche Hilfe).' },
      'hilfe': { baseForm: 'die Hilfe (Pl. -n)', article: 'die', partOfSpeech: 'არსებითი სახელი', rektion: 'Hilfe für + Akkusativ', georgianMeaning: 'დახმარება', companionSurface: ['für'], grammarNote: 'მართვა: die Hilfe für + Akkusativ (დახმარება ვისთვის).' },
      'für': { baseForm: 'für (+ Akkusativ)', article: '', partOfSpeech: 'წინდებული', rektion: 'für + Akkusativ', georgianMeaning: '-თვის', grammarNote: 'წინდებული „für“ ყოველთვის მოითხოვს ბრალდებით ბრუნვას (Akkusativ).' },
      'menschen': { baseForm: 'der Mensch (Pl. -en)', article: 'der', partOfSpeech: 'არსებითი სახელი', rektion: '', georgianMeaning: 'ადამიანები', grammarNote: 'სუსტი ბრუნების არსებითი სახელი (n-Deklination).' },
      'wäre': { baseForm: 'sein (Konjunktiv II: wäre)', article: '', partOfSpeech: 'ზმნა (Konjunktiv II)', rektion: '', georgianMeaning: 'იქნებოდა', grammarNote: 'კავშირებითი კილო (Konjunktiv II) — გამოხატავს შესაძლებლობას ან ვარაუდს („იქნებოდა“).' },
      'therapie': { baseForm: 'die Therapie (Pl. -n)', article: 'die', partOfSpeech: 'არსებითი სახელი', rektion: '', georgianMeaning: 'თერაპია, მკურნალობა', grammarNote: 'მდედრობითი სქესი, სახელობითი ბრუნვა.' },
      'einer': { baseForm: 'ein / eine / ein', article: '', partOfSpeech: 'განუსაზღვრელი არტიკლი', rektion: '', georgianMeaning: '(განუსაზღვრელი არტიკლი)', grammarNote: 'მდედრობითი სქესის მიცემითი ბრუნვა (in einer Wohngemeinschaft).' },
      'wohngemeinschaft': { baseForm: 'die Wohngemeinschaft (Pl. -en)', article: 'die', partOfSpeech: 'არსებითი სახელი', rektion: 'in + Dativ', georgianMeaning: 'საერთო საცხოვრებელი / თემი (WG)', grammarNote: 'მდედრობითი სქესი (-schaft სუფიქსიანი სიტყვები ყოველთვის die არტიკლით იხმარება).' },
      'jungen': { baseForm: 'jung', article: '', partOfSpeech: 'ზედსართავი სახელი', rektion: '', georgianMeaning: 'ახალგაზრდა', grammarNote: 'სუსტი ბრუნება განსაზღვრული არტიკლის („die“) შემდეგ (die jungen Leute).' },
      'leute': { baseForm: 'die Leute (Pl.)', article: 'die', partOfSpeech: 'არსებითი სახელი', rektion: '', georgianMeaning: 'ხალხი, ადამიანები', grammarNote: 'იხმარება მხოლოდ მრავლობით რიცხვში.' },
      'werden': { baseForm: 'werden (wurde, ist geworden)', article: '', partOfSpeech: 'დამხმარე ზმნა (Passiv)', rektion: 'Vorgangspassiv Präsens', georgianMeaning: 'არიან (ვნებითი გვარის დამხმარე ზმნა)', companionSurface: ['betreut'], grammarNote: 'აწმყო დროის ვნებითი გვარი (Präsens Passiv): werden + Partizip II („betreut“).' },
      'dort': { baseForm: 'dort', article: '', partOfSpeech: 'ზმნიზედა', rektion: '', georgianMeaning: 'იქ', grammarNote: 'ადგილის ზმნიზედა.' },
      'pädagogen': { baseForm: 'der Pädagoge (Pl. -n)', article: 'der', partOfSpeech: 'არსებითი სახელი', rektion: 'von + Dativ', georgianMeaning: 'პედაგოგები', grammarNote: 'სუსტი ბრუნება (n-Deklination), მიცემითი ბრუნვა (von Pädagogen).' },
      'therapeuten': { baseForm: 'der Therapeut (Pl. -en)', article: 'der', partOfSpeech: 'არსებითი სახელი', rektion: 'von + Dativ', georgianMeaning: 'თერაპევტები', grammarNote: 'სუსტი ბრუნება (n-Deklination).' },
      'betreut': { baseForm: 'betreuen (betreute, betreut)', article: '', partOfSpeech: 'ზმნა (Partizip II)', rektion: '+ Akkusativ', georgianMeaning: 'მეთვალყურეობის/მზრუნველობის ქვეშ მყოფი', companionSurface: ['werden'], grammarNote: 'განუყოფელი თავსართი „be-“ (Partizip II-ში ge- არ ემატება).' },
      'bestimmte': { baseForm: 'bestimmt', article: '', partOfSpeech: 'ზედსართავი სახელი', rektion: '', georgianMeaning: 'განსაზღვრული, კონკრეტული', grammarNote: 'Akkusativ Plural უარტიკლოდ (bestimmte Aufgaben).' },
      'aufgaben': { baseForm: 'die Aufgabe (Pl. -n)', article: 'die', partOfSpeech: 'არსებითი სახელი', rektion: 'Aufgaben erfüllen', georgianMeaning: 'დავალებები, მოვალეობები', grammarNote: 'მდედრობითი სქესი, მრავლობითი რიცხვი.' },
      'erfüllen': { baseForm: 'erfüllen (erfüllte, erfüllt)', article: '', partOfSpeech: 'ზმნა', rektion: 'haben + zu + Infinitiv', georgianMeaning: 'შესრულება (უნდა შეასრულონ)', companionSurface: ['haben', 'zu'], grammarNote: 'კონსტრუქცია „haben + zu + Infinitiv“ გამოხატავს აუცილებლობას/ვალდებულებას (= müssen).' },
      'beispiel': { baseForm: 'das Beispiel (Pl. -e)', article: 'das', partOfSpeech: 'არსებითი სახელი', rektion: '', georgianMeaning: 'მაგალითი', grammarNote: '„zum Beispiel“ — მაგალითად.' },
      'kochen': { baseForm: 'kochen (kochte, gekocht)', article: '', partOfSpeech: 'ზმნა', rektion: '', georgianMeaning: 'საჭმლის მომზადება', grammarNote: 'ინფინიტივი ჩამონათვალში.' },
      'einkaufen': { baseForm: 'ein·kaufen (kaufte ein, eingekauft)', article: '', partOfSpeech: 'თავსართმოცილებადი ზმნა', rektion: '', georgianMeaning: 'საყიდლებზე სიარული', grammarNote: 'თავსართმოცილებადი ზმნა („ein-“).' },
      'saubermachen': { baseForm: 'sauber·machen (machte sauber, saubergemacht)', article: '', partOfSpeech: 'თავსართმოცილებადი ზმნა', rektion: '', georgianMeaning: 'დალაგება, დასუფთავება', grammarNote: 'თავსართმოცილებადი ზმნა („sauber-“).' },
      'usw.': { baseForm: 'und so weiter (usw.)', article: '', partOfSpeech: 'შემოკლება', rektion: '', georgianMeaning: 'და ა.შ. (და ასე შემდეგ)', grammarNote: 'გერმანული შემოკლება: und so weiter.' },
      'verantwortung': { baseForm: 'die Verantwortung (Sg.)', article: 'die', partOfSpeech: 'არსებითი სახელი', rektion: 'Verantwortung übernehmen für + Akkusativ', georgianMeaning: 'პასუხისმგებლობა', companionSurface: ['für', 'übernehmen'], grammarNote: 'მყარი შესიტყვება: Verantwortung übernehmen für + Akkusativ (პასუხისმგებლობის აღება რაიმეზე).' },
      'gruppe': { baseForm: 'die Gruppe (Pl. -n)', article: 'die', partOfSpeech: 'არსებითი სახელი', rektion: 'für + Akkusativ', georgianMeaning: 'ჯგუფი', grammarNote: 'მდედრობითი სქესი, ბრალდებითი ბრუნვა (für die Gruppe).' },
      'übernehmen': { baseForm: 'übernehmen (übernahm, übernommen)', article: '', partOfSpeech: 'ზმნა', rektion: 'Verantwortung übernehmen für + Akkusativ', georgianMeaning: 'აღება, საკუთარ თავზე აღება', companionSurface: ['verantwortung', 'für', 'zu'], grammarNote: 'აქ „über-“ განუყოფელი თავსართია (მახვილი ფუძეზეა: übernèhmen).' },
      'müssen': { baseForm: 'müssen (musste, gemusst)', article: '', partOfSpeech: 'მოდალური ზმნა', rektion: '+ Infinitiv', georgianMeaning: 'უნდა (ვალდებულნი არიან)', companionSurface: ['lernen'], grammarNote: 'მოდალური ზმნა მე-2 ადგილზე, მთავარი ზმნა („lernen“) კი ბოლოში.' },
      'lernen': { baseForm: 'lernen (lernte, gelernt)', article: '', partOfSpeech: 'ზმნა', rektion: '+ zu + Infinitiv', georgianMeaning: 'სწავლა', companionSurface: ['müssen', 'zu', 'bewältigen'], grammarNote: 'ინფინიტივი მოდალურ ზმნასთან („müssen“) ერთად.' },
      'schwierigkeiten': { baseForm: 'die Schwierigkeit (Pl. -en)', article: 'die', partOfSpeech: 'არსებითი სახელი', rektion: '', georgianMeaning: 'სირთულეები', grammarNote: '-keit სუფიქსიანი არსებითი სახელები ყოველთვის მდედრობითი სქესისაა (die).' },
      'bewältigen': { baseForm: 'bewältigen (bewältigte, bewältigt)', article: '', partOfSpeech: 'ზმნა', rektion: '+ Akkusativ', georgianMeaning: 'დაძლევა, გამკლავება', companionSurface: ['zu'], grammarNote: 'განუყოფელი თავსართი „be-“.' },
      'anständiges': { baseForm: 'anständig', article: '', partOfSpeech: 'ზედსართავი სახელი', rektion: '', georgianMeaning: 'წესიერი, ღირსეული', grammarNote: 'Akkusativ Neutrum განუსაზღვრელი არტიკლის შემდეგ (ein anständiges Leben).' },
      'leben': { baseForm: 'das Leben (Pl. -)', article: 'das', partOfSpeech: 'არსებითი სახელი', rektion: 'ein Leben führen', georgianMeaning: 'ცხოვრება', grammarNote: '„ein anständiges Leben führen“ — წესიერი ცხოვრებით ცხოვრება.' },
      'leider': { baseForm: 'leider', article: '', partOfSpeech: 'ზმნიზედა', rektion: '', georgianMeaning: 'სამწუხაროდ', grammarNote: 'წინადადების პირველ ადგილზე დგას, რის გამოც ზმნა („gibt“) მე-2 ადგილზეა (ინვერსია).' },
      'heute': { baseForm: 'heute', article: '', partOfSpeech: 'ზმნიზედა', rektion: '', georgianMeaning: 'დღეს, დღესდღეობით', grammarNote: 'დროის ზმნიზედა.' },
      'genug': { baseForm: 'genug', article: '', partOfSpeech: 'ზმნიზედა / განუსაზღვრელი რიცხვითი', rektion: '', georgianMeaning: 'საკმარისი', grammarNote: 'უცვლელი სიტყვა არსებითი სახელის წინ.' },
      'therapieplätze': { baseForm: 'der Therapieplatz (Pl. -plätze)', article: 'der', partOfSpeech: 'რთული არსებითი სახელი', rektion: 'es gibt + Akkusativ', georgianMeaning: 'სარეაბილიტაციო/თერაპიის ადგილები', grammarNote: 'კომპოზიტი: die Therapie + der Platz (მრავლობითში: die Plätze).' },
      'oft': { baseForm: 'oft', article: '', partOfSpeech: 'ზმნიზედა', rektion: '', georgianMeaning: 'ხშირად', grammarNote: 'სიხშირის ზმნიზედა (პირველ პოზიციაზე იწვევს ინვერსიას: Oft müssen die Jugendlichen...).' },
      'lange': { baseForm: 'lange', article: '', partOfSpeech: 'ზმნიზედა', rektion: '', georgianMeaning: 'დიდხანს', grammarNote: 'დროის ხანგრძლივობის ზმნიზედა.' },
      'einen': { baseForm: 'ein / eine / ein', article: '', partOfSpeech: 'განუსაზღვრელი არტიკლი', rektion: '', georgianMeaning: '(განუსაზღვრელი არტიკლი)', grammarNote: 'მამრობითი სქესის ბრალდებითი ბრუნვა (auf einen Platz).' },
      'platz': { baseForm: 'der Platz (Pl. Plätze)', article: 'der', partOfSpeech: 'არსებითი სახელი', rektion: 'warten auf + Akkusativ', georgianMeaning: 'ადგილი', companionSurface: ['warten', 'auf'], grammarNote: 'დგას ბრალდებით ბრუნვაში (Akkusativ Maskulinum) ზმნის მართვის გამო: warten auf + Akkusativ.' },
      'warten': { baseForm: 'warten (wartete, gewartet)', article: '', partOfSpeech: 'ზმნა მართვით', rektion: 'warten auf + Akkusativ', georgianMeaning: 'ლოდინი', companionSurface: ['auf'], grammarNote: 'ზმნის მართვა: warten auf + Akkusativ (ვინმეს/რაიმეს ლოდინი).' }
    };

    const BUILTIN_SENTENCES = {
      'Jedes Jahr sterben in Deutschland viele Jugendliche an Überdosis Heroin.': 'ყოველ წელს გერმანიაში ბევრი ახალგაზრდა იღუპება ჰეროინის ზედოზირებით.',
      'Besonders in Großstädten, wie Berlin, Hamburg oder Köln, kann man Heroin in Diskotheken, in Cafés, in der U-Bahn und sogar auf den Schulhöfen kaufen.': 'განსაკუთრებით დიდ ქალაქებში, როგორიცაა ბერლინი, ჰამბურგი ან კიოლნი, ჰეროინის ყიდვა შეიძლება დისკოთეკებში, კაფეებში, მეტროსა და სკოლის ეზოებშიც კი.',
      'Es gibt unterschiedliche Ursachen, die die Jugendlichen zum Heroin führen können.': 'არსებობს სხვადასხვა მიზეზი, რამაც შეიძლება ახალგაზრდები ჰეროინამდე მიიყვანოს.',
      'Viele haben Probleme mit ihren Eltern oder in der Schule oder können keine Lehrstelle finden.': 'ბევრს აქვს პრობლემები მშობლებთან ან სკოლაში, ან ვერ პოულობს პროფესიული სწავლების (პრაქტიკის) ადგილს.',
      'Was kann man gegen das Rauschgiftproblem tun?': 'რა შეიძლება გაკეთდეს ნარკოტიკების პრობლემის წინააღმდეგ?',
      'Die Rauschgifthändler haben sich perfekt organisiert.': 'ნარკომოვაჭრეებმა თავიანთი საქმიანობა იდეალურად მოაწყვეს.',
      'Sie versuchen immer neue Kunden zu finden, es fällt ihnen leicht, die Jugendlichen zu finden, die die Drogen ausprobieren möchten.': 'ისინი ცდილობენ სულ ახალი კლიენტები იპოვონ; მათ უადვილდებათ იმ ახალგაზრდების პოვნა, რომლებსაც ნარკოტიკების გასინჯვა სურთ.',
      'Von der Polizei wurden Kontrollen in Cafés, U-Bahnhöfen und Diskotheken durchgeführt.': 'პოლიციის მიერ ჩატარდა შემოწმებები კაფეებში, მეტროსადგურებსა და დისკოთეკებში.',
      'Diese Kontrollen brachten aber nicht den erwünschten Erfolg.': 'მაგრამ ამ შემოწმებებმა სასურველი შედეგი არ გამოიღო.',
      'In Deutschland wurde dabei mit Aufklärungsarbeit begonnen, auch die Medien helfen dabei.': 'გერმანიაში ამასთანავე დაიწყო საგანმანათლებლო მუშაობა, რაშიც მედიაც ეხმარება.',
      'Es läuft im Fernseher ein kurzer Spot mit dem Titel: „Drogen — nein danke.“': 'ტელევიზიით გადის მოკლე ვიდეორგოლი სათაურით: „ნარკოტიკები — არა, გმადლობთ.“',
      'Manchmal unterstützen auch Prominente diese Spots, indem sie sich öffentlich gegen den Gebrauch von Drogen aussprechen.': 'ზოგჯერ ცნობილი ადამიანებიც უჭერენ მხარს ამ ვიდეორგოლებს იმით, რომ საჯაროდ გამოდიან ნარკოტიკების მოხმარების წინააღმდეგ.',
      'Bei süchtigen Jugendlichen nutzt die Aufklärungsarbeit nichts mehr.': 'ნარკოდამოკიდებულ ახალგაზრდებთან საგანმანათლებლო მუშაობა აღარაფერს შველის.',
      'Eine mögliche Hilfe für diese Menschen wäre eine Therapie in einer Wohngemeinschaft.': 'ამ ადამიანებისთვის ერთ-ერთი შესაძლო დახმარება იქნებოდა თერაპია საერთო საცხოვრებელ თემში.',
      'Die jungen Leute werden dort von Pädagogen und Therapeuten betreut, sie haben bestimmte Aufgaben zu erfüllen, wie zum Beispiel kochen, einkaufen, saubermachen usw.': 'ახალგაზრდებს იქ პედაგოგები და თერაპევტები მეთვალყურეობენ, მათ კონკრეტული დავალებები აქვთ შესასრულებელი, როგორიცაა მაგალითად საჭმლის მომზადება, საყიდლებზე სიარული, დალაგება და ა.შ.',
      'Und auch die Verantwortung für die Gruppe zu übernehmen.': 'და ასევე ჯგუფზე პასუხისმგებლობის საკუთარ თავზე აღება.',
      'Sie müssen lernen, die Schwierigkeiten zu bewältigen und ein anständiges Leben führen.': 'მათ უნდა ისწავლონ სირთულეების დაძლევა და წესიერი ცხოვრებით ცხოვრება.',
      'Leider gibt es heute nicht genug Therapieplätze.': 'სამწუხაროდ, დღეს არ არის საკმარისი სარეაბილიტაციო ადგილები.',
      'Oft müssen die Jugendlichen lange auf einen Platz warten.': 'ხშირად ახალგაზრდებს დიდხანს უწევთ ადგილის ლოდინი.'
    };

    const SEPARABLE_PREFIXES = [
      'zusammen', 'zurück', 'weiter', 'statt', 'teil', 'fest', 'raus', 'rein',
      'nach', 'vor', 'weg', 'los', 'hin', 'her', 'ein', 'bei', 'auf', 'aus',
      'an', 'ab', 'um', 'zu', 'mit'
    ];

    const VERB_REKTION_RULES = [
      { stem: 'warten', prep: 'auf', formula: 'warten auf + Akkusativ', meaning: 'ლოდინი' },
      { stem: 'wartet', prep: 'auf', formula: 'warten auf + Akkusativ', meaning: 'ლოდინი' },
      { stem: 'sterben', prep: 'an', formula: 'sterben an + Dativ', meaning: 'სიკვდილი/დაღუპვა (რაიმეთი)' },
      { stem: 'stirbt', prep: 'an', formula: 'sterben an + Dativ', meaning: 'სიკვდილი/დაღუპვა (რაიმეთი)' },
      { stem: 'leiden', prep: 'unter', formula: 'leiden unter + Dativ', meaning: 'ტანჯვა, შეწუხება (რაიმეთი)' },
      { stem: 'leidet', prep: 'unter', formula: 'leiden unter + Dativ', meaning: 'ტანჯვა, შეწუხება (რაიმეთი)' },
      { stem: 'führen', prep: 'zu', formula: 'führen zu + Dativ', meaning: 'მიყვანა, გამოწვევა' },
      { stem: 'führt', prep: 'zu', formula: 'führen zu + Dativ', meaning: 'მიყვანა, გამოწვევა' },
      { stem: 'beginnen', prep: 'mit', formula: 'beginnen mit + Dativ', meaning: 'დაწყება (რაიმეთი)' },
      { stem: 'begonnen', prep: 'mit', formula: 'beginnen mit + Dativ', meaning: 'დაწყება (რაიმეთი)' },
      { stem: 'aussprechen', prep: 'gegen', formula: 'sich aus·sprechen gegen + Akkusativ', meaning: 'წინააღმდეგ გამოსვლა' },
      { stem: 'denken', prep: 'an', formula: 'denken an + Akkusativ', meaning: 'ფიქრი (ვინმეზე/რაიმეზე)' },
      { stem: 'denkt', prep: 'an', formula: 'denken an + Akkusativ', meaning: 'ფიქრი (ვინმეზე/რაიმეზე)' },
      { stem: 'glauben', prep: 'an', formula: 'glauben an + Akkusativ', meaning: 'რწმენა, დაჯერება' },
      { stem: 'interessieren', prep: 'für', formula: 'sich interessieren für + Akkusativ', meaning: 'დაინტერესება' },
      { stem: 'kümmern', prep: 'um', formula: 'sich kümmern um + Akkusativ', meaning: 'ზრუნვა' },
      { stem: 'abhängen', prep: 'von', formula: 'ab·hängen von + Dativ', meaning: 'დამოკიდებულება' },
      { stem: 'sprechen', prep: 'über', formula: 'sprechen über + Akkusativ', meaning: 'საუბარი (რაიმეზე)' },
      { stem: 'helfen', prep: '', formula: 'helfen + Dativ', meaning: 'დახმარება' },
      { stem: 'gehören', prep: 'zu', formula: 'gehören zu + Dativ', meaning: 'მიკუთვნება' },
      { stem: 'beitragen', prep: 'zu', formula: 'bei·tragen zu + Dativ', meaning: 'წვლილის შეტანა' },
      { stem: 'teilnehmen', prep: 'an', formula: 'teil·nehmen an + Dativ', meaning: 'მონაწილეობის მიღება' }
    ];

    const WELCOME_TEXT = {
      id: 'welcome-intro',
      title: 'Willkommen',
      content: `Willkommen bei LerneDeutschEinfach.ge!

Diese Website wurde entwickelt, um das Lesen und Bearbeiten deutscher Texte während des Sprachenlernens einfacher, übersichtlicher und effektiver zu gestalten. Sie hilft Ihnen dabei, neue Wörter direkt im Satzzusammenhang zu verstehen und Ihren Wortschatz Schritt für Schritt zu erweitern.

Wählen Sie einen vorhandenen Text aus oder fügen Sie Ihren eigenen Text ein. Klicken Sie auf ein beliebiges Wort, um seine Bedeutung und – sofern verfügbar – weitere Informationen zur Grundform, zum Artikel, zur Wortart und zur Grammatik im jeweiligen Satz zu erhalten.

Sie können wichtige Wörter markieren und speichern, Ihre persönliche Vokabelliste jederzeit aufrufen und die gespeicherten Wörter später mit Lernkarten wiederholen. Auf diese Weise lernen Sie neue Begriffe nicht isoliert, sondern im natürlichen sprachlichen Zusammenhang.

Wir wünschen Ihnen viel Freude beim Lesen und viel Erfolg beim Deutschlernen!`
    };

    const SAMPLE_B1_B2_TEXT = {
      title: 'Text N6 — Digitale Medien im Alltag',
      content: `Immer mehr junge Menschen verbringen täglich mehrere Stunden vor dem Bildschirm. Obwohl soziale Netzwerke viele Möglichkeiten bieten, mit Freunden in Kontakt zu bleiben, weisen Experten auf die Risiken hin. Wer sich ständig mit anderen vergleicht, leidet oft unter Unzufriedenheit und Schlafstörungen. Deshalb schlagen Pädagogen vor, bewusste Pausen einzulegen und offline Hobbys zu pflegen.`
    };

    // =========================================================================
    // 2. APPLICATION STATE & INITIALIZATION
    // =========================================================================
    const state = {
      texts: [WELCOME_TEXT],
      activeTextId: 'welcome-intro',
      editingTextId: null,
      savedWords: {},
      aiCache: {},
      geminiKey: '',
      activeSelection: null,
      currentAnalysis: null,
      drawerFilter: 'all',
      flashcards: [],
      fcIdx: 0,
      fcFlipped: false,
      activeTextUpdatedAt: 0,
      deletedTextIds: {},
      deletedWordIds: {},
      _revision: 0,
      activeTab: 'reader',
      hwHistory: [],
      hwHistoryUpdatedAt: 0,
      hwPromptImages: [],
      hwAnswerImages: [],
      lastHwResult: null,
      analytics: { uniqueUsers: 1, totalVisits: 1, knownDevices: [] }
    };

    function getDeviceUid() {
      let uid = null;
      try { uid = localStorage.getItem(KEYS.DEVICE_UID); } catch (_) {}
      if (!uid) {
        uid = 'uid_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
        try { localStorage.setItem(KEYS.DEVICE_UID, uid); } catch (_) {}
      }
      return uid;
    }

    function trackUniqueVisitor() {
      const uid = getDeviceUid();
      try {
        const raw = localStorage.getItem(KEYS.ANALYTICS);
        const parsed = raw ? JSON.parse(raw) : { uniqueUsers: 0, totalVisits: 0, knownDevices: [] };
        if (!Array.isArray(parsed.knownDevices)) parsed.knownDevices = [];
        if (!parsed.knownDevices.includes(uid)) {
          parsed.knownDevices.push(uid);
          parsed.uniqueUsers = parsed.knownDevices.length;
        }
        parsed.totalVisits = (parsed.totalVisits || 0) + 1;
        state.analytics = parsed;
        localStorage.setItem(KEYS.ANALYTICS, JSON.stringify(parsed));
      } catch (e) {
        state.analytics = { uniqueUsers: 1, totalVisits: 1, knownDevices: [uid] };
      }
      const el = document.getElementById('uniqueUsersCountLabel');
      if (el) el.textContent = state.analytics.uniqueUsers || 1;
    }

    let localScope = null;
    const SESSION_UID_KEY = 'lte_session_uid_v1';

    function readSessionUid() {
      try {
        const saved = localStorage.getItem(SESSION_UID_KEY);
        if (saved === null) return localStorage.getItem(KEYS.ACCOUNT_OWNER_UID) || null;
        return saved || null;
      } catch (_) { return null; }
    }

    function writeSessionUid(uid) {
      try { localStorage.setItem(SESSION_UID_KEY, uid || ''); } catch (_) {}
    }

    function scopedStorageKey(key, uid = localScope) {
      return `${key}__${uid || 'guest'}`;
    }

    function readScoped(key, uid = localScope) {
      try { return localStorage.getItem(scopedStorageKey(key, uid)); } catch (_) { return null; }
    }

    function writeScoped(key, value, uid = localScope) {
      const fullKey = scopedStorageKey(key, uid);
      try {
        localStorage.setItem(fullKey, value);
        return true;
      } catch (_) {
        try {
          Object.keys(localStorage)
            .filter(n => n.startsWith(KEYS.AI_CACHE) || n === KEYS.GEMINI_MODELS_CACHE)
            .forEach(n => localStorage.removeItem(n));
          localStorage.setItem(fullKey, value);
          return true;
        } catch (e) {
          console.warn('Scoped storage warning:', e);
          if (key !== KEYS.AI_CACHE) {
            showToast('⚠️ ბრაუზერის მეხსიერება სავსეა — ცვლილება ვერ შეინახა. ჩამოტვირთეთ სარეზერვო ასლი.');
          }
          return false;
        }
      }
    }

    const isPlainObject = v => !!v && typeof v === 'object' && !Array.isArray(v);

    function readStoredJson(key, uid, isValid) {
      const raw = readScoped(key, uid);
      if (!raw) return null;
      try {
        const value = JSON.parse(raw);
        if (isValid(value)) return value;
      } catch (_) {}
      console.warn('Damaged local data set aside:', key);
      try {
        localStorage.setItem(`${scopedStorageKey(key, uid)}__corrupt`, raw);
        if (uid) localStorage.removeItem(`${CLOUD_LAST_PULL_KEY}_${uid}`);
      } catch (_) {}
      return null;
    }

    function resetWorkingState() {
      state.texts = [WELCOME_TEXT];
      state.activeTextId = WELCOME_TEXT.id;
      state.savedWords = {};
      state.aiCache = {};
      state.geminiKey = '';
      state.activeTextUpdatedAt = 0;
      state.deletedTextIds = {};
      state.deletedWordIds = {};
      state.activeSelection = null;
      state.currentAnalysis = null;
      state.flashcards = [];
      state.hwHistory = [];
      state.hwHistoryUpdatedAt = 0;
      state.hwPromptImages = [];
      state.hwAnswerImages = [];
      state.lastHwResult = null;
    }

    function migrateLegacyLocalData(targetUid = null) {
      const owner = (() => { try { return localStorage.getItem(KEYS.ACCOUNT_OWNER_UID); } catch (_) { return null; } })();
      const destinationUid = owner || null;
      const keys = [KEYS.TEXTS, KEYS.ACTIVE_TEXT, KEYS.SAVED_WORDS, KEYS.AI_CACHE, KEYS.GEMINI_KEY,
        KEYS.ACTIVE_TEXT_UPDATED_AT, KEYS.DELETED_TEXT_IDS, KEYS.DELETED_WORD_IDS];
      keys.forEach(key => {
        const scoped = scopedStorageKey(key, destinationUid);
        try {
          if (localStorage.getItem(scoped) === null) {
            const legacy = localStorage.getItem(key);
            if (legacy !== null) localStorage.setItem(scoped, legacy);
          }
          localStorage.removeItem(key);
        } catch (_) {}
      });
    }

    function loadState(scopeUid = null) {
      localScope = scopeUid;
      resetWorkingState();
      try {
        const texts = readStoredJson(KEYS.TEXTS, scopeUid, Array.isArray);
        if (texts) {
          const valid = texts.filter(t => isPlainObject(t) && typeof t.id === 'string'
            && typeof t.title === 'string' && typeof t.content === 'string' && t.id !== 'sample-heroin-n5');
          if (valid.length > 0) {
            state.texts = valid;
            if (!state.texts.some(t => t.id === 'welcome-intro')) state.texts.unshift(WELCOME_TEXT);
          }
        }
        const rawActive = readScoped(KEYS.ACTIVE_TEXT, scopeUid);
        state.activeTextId = rawActive && state.texts.some(t => t.id === rawActive) ? rawActive : state.texts[0].id;

        const words = readStoredJson(KEYS.SAVED_WORDS, scopeUid, isPlainObject) || {};
        Object.entries(words).forEach(([id, w]) => { if (isPlainObject(w)) state.savedWords[id] = w; });

        const cache = readStoredJson(KEYS.AI_CACHE, scopeUid, isPlainObject) || {};
        Object.keys(cache).forEach(k => {
          if (cache[k] && typeof cache[k] === 'object' && cache[k].source === 'groq') delete cache[k];
        });
        state.aiCache = cache;

        state.geminiKey = readScoped(KEYS.GEMINI_KEY, scopeUid) || '';
        state.activeTextUpdatedAt = Number(readScoped(KEYS.ACTIVE_TEXT_UPDATED_AT, scopeUid) || '0') || 0;
        state.deletedTextIds = readStoredJson(KEYS.DELETED_TEXT_IDS, scopeUid, isPlainObject) || {};
        state.deletedWordIds = readStoredJson(KEYS.DELETED_WORD_IDS, scopeUid, isPlainObject) || {};
        const hwHist = readStoredJson(KEYS.HW_HISTORY, scopeUid, Array.isArray);
        state.hwHistory = hwHist ? hwHist.slice(0, LIMITS.MAX_HW_HISTORY) : [];
        state.hwHistoryUpdatedAt = Number(readScoped(KEYS.HW_HISTORY_UPDATED_AT, scopeUid) || '0') || 0;
        if (!state.hwHistoryUpdatedAt && state.hwHistory.length) {
          state.hwHistoryUpdatedAt = Math.max(0, ...state.hwHistory.map(h => Number(h?.createdAt) || 0));
        }
      } catch (e) {
        console.warn('State load fallback:', e);
      }
    }

    function saveState() {
      state._revision = (state._revision || 0) + 1;
      const ok = [
        writeScoped(KEYS.TEXTS, JSON.stringify(state.texts)),
        writeScoped(KEYS.SAVED_WORDS, JSON.stringify(state.savedWords)),
        writeScoped(KEYS.DELETED_TEXT_IDS, JSON.stringify(state.deletedTextIds || {})),
        writeScoped(KEYS.DELETED_WORD_IDS, JSON.stringify(state.deletedWordIds || {})),
        writeScoped(KEYS.ACTIVE_TEXT, state.activeTextId),
        writeScoped(KEYS.ACTIVE_TEXT_UPDATED_AT, String(state.activeTextUpdatedAt || 0)),
        writeScoped(KEYS.GEMINI_KEY, state.geminiKey),
        writeScoped(KEYS.HW_HISTORY, JSON.stringify((state.hwHistory || []).slice(0, LIMITS.MAX_HW_HISTORY))),
        writeScoped(KEYS.HW_HISTORY_UPDATED_AT, String(state.hwHistoryUpdatedAt || 0))
      ].every(Boolean);
      writeScoped(KEYS.AI_CACHE, JSON.stringify(state.aiCache));
      if (typeof scheduleCloudSync === 'function') {
        scheduleCloudSync();
      }
      return ok;
    }

    function reloadFromOtherTab() {
      const activeId = state.activeTextId;
      const selection = state.activeSelection;
      const analysis = state.currentAnalysis;
      const flashcards = state.flashcards;
      loadState(localScope);
      state.flashcards = flashcards;
      if (state.texts.some(t => t.id === activeId)) state.activeTextId = activeId;
      if (selection && state.texts.some(t => t.id === selection.textId)) {
        state.activeSelection = selection;
        state.currentAnalysis = analysis;
      } else if (selection) {
        closePopover();
      }
      refreshScopeUI();
    }

    function refreshScopeUI() {
      renderReader();
      renderDrawerWordList();
      updateApiStatusPill();
      renderAiQuotaDashboard();
      if (typeof updateHwGateUI === 'function') updateHwGateUI();
      if (typeof renderHwHistoryList === 'function') renderHwHistoryList();
    }

    function clearPrivateViews() {
      try { activeFetchController?.abort(); } catch (_) {}
      try { activeHomeworkController?.abort(); } catch (_) {}
      if (typeof homeworkWordCache !== 'undefined') homeworkWordCache.clear();
      closePopover();
      closeNewTextModal();
      closeFlashcardsModal();
      closeApiModal();
      ['geminiApiKeyInput', 'modalTextTitle', 'modalTextContent', 'drawerSearchInput',
        'hwPromptText', 'hwAnswerText', 'hwConfirmPrompt', 'hwConfirmAnswer'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
      });
      // Clear the previous account's homework content from the visible DOM as well as state.
      state.hwPromptImages = [];
      state.hwAnswerImages = [];
      state.lastHwResult = null;
      if (typeof renderHwImageThumbs === 'function') renderHwImageThumbs();
      ['hwLoadingCard', 'hwConfirmCard', 'hwResultCard'].forEach(id => {
        document.getElementById(id)?.classList.add('hidden');
      });
      document.getElementById('hwWordInfoPopover')?.remove();
      ['fcFrontGeorgian', 'fcFrontSentenceKa', 'fcBackGermanBase', 'fcBackSentenceDe', 'fcBackSynonyms', 'aiTestResultBox'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.textContent = '';
      });
    }

    function escapeHtml(str) {
      return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function normalizeGerman(str) {
      return String(str || '').toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
    }

    function getOccurrenceId(textId, sentenceIdx, tokenIdx) {
      return `${textId}::s${sentenceIdx}::t${tokenIdx}`;
    }

    function getPhraseOccurrenceId(textId, sentenceIdx, startTokenIdx, endTokenIdx) {
      return `${textId}::s${sentenceIdx}::p${startTokenIdx}-${endTokenIdx}`;
    }

    function showToast(msg) {
      const banner = document.getElementById('toastBanner');
      const text = document.getElementById('toastText');
      if (!banner || !text) return;
      text.textContent = msg;
      banner.classList.remove('opacity-0');
      clearTimeout(window._toastTimer);
      window._toastTimer = setTimeout(() => banner.classList.add('opacity-0'), 2600);
    }

    function showConfirmDialog(title, message, okLabel = 'დადასტურება', isDanger = false) {
      return new Promise((resolve) => {
        const modal = document.getElementById('confirmDialogModal');
        const titleEl = document.getElementById('confirmDialogTitle');
        const msgEl = document.getElementById('confirmDialogMessage');
        const okBtn = document.getElementById('confirmDialogOkBtn');
        const cancelBtn = document.getElementById('confirmDialogCancelBtn');
        if (!modal || !titleEl || !msgEl || !okBtn || !cancelBtn) {
          resolve(false);
          return;
        }
        titleEl.textContent = title;
        msgEl.textContent = message;
        okBtn.textContent = okLabel;
        okBtn.className = isDanger
          ? 'px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-xs'
          : 'px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-xs';
        modal.classList.remove('hidden');

        const cleanup = (result) => {
          modal.classList.add('hidden');
          okBtn.removeEventListener('click', onOk);
          cancelBtn.removeEventListener('click', onCancel);
          modal.removeEventListener('click', onBackdrop);
          resolve(result);
        };
        const onOk = () => cleanup(true);
        const onCancel = () => cleanup(false);
        const onBackdrop = (e) => { if (e.target === modal) cleanup(false); };

        okBtn.addEventListener('click', onOk);
        cancelBtn.addEventListener('click', onCancel);
        modal.addEventListener('click', onBackdrop);
      });
    }

