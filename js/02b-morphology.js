    // =========================================================================
    // 3b. DETERMINISTIC GERMAN NORMALIZATION (LEMMAS, SEPARABLE VERBS, PHRASES)
    // =========================================================================
    // Pure functions: no DOM, no network, no state. The layer only asserts a lemma
    // it can derive from the tables below; everything else is left to the AI.
    // Confidence "high" may correct an AI or cached answer, "medium" is only a hint.
    const Morph = (() => {
      const words = s => s.trim().split(/\s+/);
      const lc = s => String(s || '').toLocaleLowerCase('de-DE');

      // ---- Verbs --------------------------------------------------------------
      // infinitive|3rd person present (if irregular)|Präteritum|Partizip II|"s" = sein
      const STRONG = `backen|||gebacken befehlen|befiehlt|befahl|befohlen beginnen||begann|begonnen beißen||biss|gebissen bergen|birgt|barg|geborgen biegen||bog|gebogen bieten||bot|geboten binden||band|gebunden bitten||bat|gebeten blasen|bläst|blies|geblasen bleiben||blieb|geblieben|s braten|brät|briet|gebraten brechen|bricht|brach|gebrochen brennen||brannte|gebrannt bringen||brachte|gebracht denken||dachte|gedacht empfehlen|empfiehlt|empfahl|empfohlen essen|isst|aß|gegessen fahren|fährt|fuhr|gefahren|s fallen|fällt|fiel|gefallen|s fangen|fängt|fing|gefangen finden||fand|gefunden fliegen||flog|geflogen|s fliehen||floh|geflohen|s fließen||floss|geflossen|s fressen|frisst|fraß|gefressen frieren||fror|gefroren geben|gibt|gab|gegeben gehen||ging|gegangen|s gelingen||gelang|gelungen|s gelten|gilt|galt|gegolten genießen||genoss|genossen geschehen|geschieht|geschah|geschehen|s gewinnen||gewann|gewonnen gießen||goss|gegossen gleichen||glich|geglichen graben|gräbt|grub|gegraben greifen||griff|gegriffen halten|hält|hielt|gehalten hängen||hing|gehangen heben||hob|gehoben heißen||hieß|geheißen helfen|hilft|half|geholfen kennen||kannte|gekannt klingen||klang|geklungen kommen||kam|gekommen|s laden|lädt|lud|geladen lassen|lässt|ließ|gelassen laufen|läuft|lief|gelaufen|s leiden||litt|gelitten leihen||lieh|geliehen lesen|liest|las|gelesen liegen||lag|gelegen lügen||log|gelogen meiden||mied|gemieden messen|misst|maß|gemessen nehmen|nimmt|nahm|genommen nennen||nannte|genannt pfeifen||pfiff|gepfiffen raten|rät|riet|geraten reiben||rieb|gerieben reißen||riss|gerissen reiten||ritt|geritten|s rennen||rannte|gerannt|s riechen||roch|gerochen rufen||rief|gerufen scheiden||schied|geschieden scheinen||schien|geschienen schieben||schob|geschoben schießen||schoss|geschossen schlafen|schläft|schlief|geschlafen schlagen|schlägt|schlug|geschlagen schleichen||schlich|geschlichen|s schließen||schloss|geschlossen schmeißen||schmiss|geschmissen schneiden||schnitt|geschnitten schreiben||schrieb|geschrieben schreien||schrie|geschrien schreiten||schritt|geschritten|s schweigen||schwieg|geschwiegen schwimmen||schwamm|geschwommen|s schwören||schwor|geschworen sehen|sieht|sah|gesehen senden||sandte|gesandt singen||sang|gesungen sinken||sank|gesunken|s sitzen||saß|gesessen sprechen|spricht|sprach|gesprochen springen||sprang|gesprungen|s stechen|sticht|stach|gestochen stehen||stand|gestanden stehlen|stiehlt|stahl|gestohlen steigen||stieg|gestiegen|s sterben|stirbt|starb|gestorben|s stinken||stank|gestunken stoßen|stößt|stieß|gestoßen streichen||strich|gestrichen streiten||stritt|gestritten tragen|trägt|trug|getragen treffen|trifft|traf|getroffen treiben||trieb|getrieben treten|tritt|trat|getreten trinken||trank|getrunken tun|tut|tat|getan verderben|verdirbt|verdarb|verdorben vergessen|vergisst|vergaß|vergessen verlieren||verlor|verloren wachsen|wächst|wuchs|gewachsen|s waschen|wäscht|wusch|gewaschen weichen||wich|gewichen|s weisen||wies|gewiesen wenden||wandte|gewandt werben|wirbt|warb|geworben werfen|wirft|warf|geworfen wiegen||wog|gewogen ziehen||zog|gezogen zwingen||zwang|gezwungen winden||wand|gewunden schwinden||schwand|geschwunden|s zeihen||zieh|geziehen trügen||trog|getrogen misslingen||misslang|misslungen|s missverstehen||missverstand|missverstanden`;

      // Irregular paradigms listed in full.
      const IRREGULAR = {
        sein: ['bin bist ist sind seid sei seist seien seiest', 'war warst waren wart wäre wärst wären wärt', 'gewesen', 'war', 's'],
        haben: ['habe hast hat haben habt', 'hatte hattest hatten hattet hätte hättest hätten hättet', 'gehabt', 'hatte'],
        werden: ['werde wirst wird werden werdet', 'wurde wurdest wurden wurdet würde würdest würden würdet', 'geworden worden', 'wurde', 's'],
        können: ['kann kannst können könnt könne', 'konnte konntest konnten konntet könnte könntest könnten könntet', 'gekonnt', 'konnte'],
        müssen: ['muss musst müssen müsst müsse', 'musste musstest mussten musstet müsste müsstest müssten müsstet', 'gemusst', 'musste'],
        dürfen: ['darf darfst dürfen dürft dürfe', 'durfte durftest durften durftet dürfte dürftest dürften dürftet', 'gedurft', 'durfte'],
        sollen: ['soll sollst sollen sollt solle', 'sollte solltest sollten solltet', 'gesollt', 'sollte'],
        wollen: ['will willst wollen wollt wolle', 'wollte wolltest wollten wolltet', 'gewollt', 'wollte'],
        mögen: ['mag magst mögen mögt möge', 'mochte mochtest mochten mochtet möchte möchtest möchten möchtet', 'gemocht', 'mochte'],
        wissen: ['weiß weißt wissen wisst wisse', 'wusste wusstest wussten wusstet wüsste wüsstest wüssten wüsstet', 'gewusst', 'wusste']
      };

      const WEAK = `achten ändern ängstigen antworten arbeiten ärgern atmen baden bauen beten bewegen bilden blicken blühen brauchen bremsen buchen bummeln danken dauern decken dienen drehen drücken duschen ehren eilen einigen ekeln enden erben feiern fehlen feilen fliehen folgen fordern fördern fragen freuen führen fühlen füllen fürchten glauben glühen gratulieren grüßen gucken handeln hassen heilen heiraten heizen hoffen holen horchen hören hüpfen husten interessieren irren jagen jubeln kämpfen kaufen kehren kennzeichnen klagen klären klatschen kleben kleiden klettern klingeln klopfen knüpfen kochen konzentrieren kosten kratzen kriegen kühlen kümmern kündigen kürzen küssen lachen lächeln landen langweilen lauschen leben leeren legen lehnen lehren leiten lernen leuchten lieben liefern loben lohnen löschen lösen machen malen meinen melden merken mieten mischen mögen nähen nähern nutzen nützen öffnen ordnen organisieren packen parken passen passieren pflanzen pflegen planen probieren prüfen putzen quälen rasen rauchen räumen rechnen reden regeln regnen reichen reinigen reisen retten richten rollen rücken ruhen rühren sagen sammeln säubern schaden schaffen schalten schätzen schauen schenken schicken schimpfen schmecken schmerzen schmücken schneien schonen schrecken schütteln schützen schwächen segeln sehnen setzen siegen sorgen spannen sparen spazieren speichern spielen spülen spüren stammen starren starten staunen stecken stellen stempeln stimmen stören strahlen strecken streben studieren stürzen suchen summen tanken tanzen tasten tauchen tauschen teilen telefonieren testen töten träumen trauen trauern trennen trocknen tropfen trösten turnen üben urteilen wachen wagen wählen wandern warnen warten wechseln wecken wehren weigern weinen weiten wiegen winken wirken wischen wohnen wollen wundern wünschen würzen zählen zahlen zaubern zeichnen zeigen zelten zeugen zielen zittern zögern zweifeln zahnen`;

      // Inseparable and fused verbs; strong ones inherit from their base verb.
      const INSEPARABLE = `beachten beantworten bearbeiten bedanken bedenken bedienen befinden befragen befreien begegnen begeistern beginnen begleiten begreifen begründen begrüßen behalten behandeln behaupten beherrschen bekommen beleben belegen beleidigen belohnen bemerken benutzen benötigen beobachten beraten berechnen bereiten berichten beruhigen berühren beschließen beschreiben beschweren besichtigen besiegen besitzen besorgen besprechen bestehen bestellen bestimmen bestrafen besuchen beteiligen betonen betrachten betragen betreffen betreten betreuen betrügen bewahren bewältigen bewegen beweisen bewerben bewerten bewohnen bewundern bezahlen bezeichnen beziehen empfangen empfehlen empfinden entdecken entfallen entfernen entführen enthalten entkommen entlassen entscheiden entschließen entschuldigen entspannen entsprechen entstehen enttäuschen entwickeln erfahren erfinden erfolgen erforschen erfüllen ergänzen ergeben erhalten erheben erhöhen erholen erinnern erkälten erkennen erklären erkundigen erlauben erleben erledigen erleichtern erlernen ermöglichen ernähren ernennen erobern eröffnen erraten erreichen errichten erscheinen erschrecken ersetzen erstellen ertragen ertrinken erwachen erwähnen erwarten erweitern erwerben erzählen erzeugen erziehen gebrauchen gedenken gefallen gehorchen gehören gelangen gelingen geloben genehmigen genießen genügen geraten geschehen gestalten gestatten gestehen gewähren gewinnen gewöhnen misslingen missverstehen missbrauchen misstrauen überfahren überfallen überfordern übergeben übergehen überholen überlassen überleben überlegen übernachten übernehmen überprüfen überraschen überreden übersehen übersetzen übertragen übertreiben überweisen überwinden überzeugen umarmen umfassen umgeben unterbrechen unterhalten unternehmen unterrichten unterscheiden unterschreiben unterstreichen unterstützen untersuchen verabreden verabschieden verachten verändern veranlassen veranstalten verantworten verarbeiten verärgern verbergen verbessern verbieten verbinden verbrauchen verbreiten verbrennen verbringen verdanken verdienen vereinbaren vereinen verfahren verfassen verfolgen verfügen vergeben vergehen vergessen vergleichen verhaften verhalten verhandeln verheiraten verhindern verirren verkaufen verkleiden verkürzen verlangen verlängern verlassen verlaufen verlegen verletzen verlieben verlieren verloben vermeiden vermieten vermissen vermitteln vermuten vernachlässigen vernichten veröffentlichen verpacken verpassen verpflichten verraten verreisen versagen versammeln versäumen verschaffen verschieben verschlafen verschließen verschmutzen verschreiben verschwinden versehen versichern versorgen verspäten versprechen verstärken verstecken verstehen verstoßen versuchen verteidigen verteilen vertragen vertrauen vertreten verursachen verurteilen verwalten verwandeln verwechseln verweigern verwenden verwirklichen verwirren verwöhnen verzeihen verzichten verzweifeln widerlegen widersprechen widmen wiederholen zerbrechen zerreißen zerstören bedeuten bemühen`;

      const SEPARABLE = `ab|bauen ab|biegen ab|brechen ab|fahren ab|fliegen ab|geben ab|hängen ab|holen ab|lehnen ab|machen ab|nehmen ab|sagen ab|schaffen ab|schalten ab|schließen ab|schreiben ab|steigen ab|stimmen ab|waschen an|bieten an|binden an|bringen an|dauern an|erkennen an|fangen an|fassen an|geben an|gehen an|gehören an|greifen an|haben an|halten an|klagen an|klicken an|klopfen an|kommen an|kreuzen an|kündigen an|lachen an|legen an|machen an|melden an|nehmen an|passen an|probieren an|reden an|rufen an|schalten an|schauen an|schließen an|sehen an|sprechen an|starren an|stellen an|strengen an|treiben an|treten an|ziehen an|zünden auf|bauen auf|bewahren auf|essen auf|fallen auf|fordern auf|führen auf|geben auf|gehen auf|halten auf|heben auf|hören auf|klären auf|kommen auf|laden auf|machen auf|nehmen auf|passen auf|räumen auf|regen auf|schlagen auf|schreiben auf|stehen auf|steigen auf|stellen auf|tauchen auf|teilen auf|treten auf|wachen auf|wachsen auf|wecken aus|bilden aus|brechen aus|breiten aus|denken aus|drücken aus|fallen aus|führen aus|füllen aus|geben aus|gehen aus|halten aus|kennen aus|kommen aus|lachen aus|leihen aus|lösen aus|machen aus|nutzen aus|packen aus|probieren aus|räumen aus|reichen aus|richten aus|ruhen aus|schalten aus|schließen aus|sehen aus|sprechen aus|steigen aus|stellen aus|suchen aus|teilen aus|tauschen aus|wählen aus|wandern aus|weichen aus|wirken aus|ziehen bei|bringen bei|fügen bei|legen bei|stehen bei|tragen bei|treten durch|führen durch|halten durch|lesen durch|setzen ein|atmen ein|brechen ein|fallen ein|führen ein|gehen ein|greifen ein|kaufen ein|kehren ein|laden ein|leben ein|leiten ein|lösen ein|nehmen ein|ordnen ein|packen ein|reichen ein|reisen ein|richten ein|schalten ein|schenken ein|schlafen ein|schließen ein|schränken ein|sehen ein|setzen ein|steigen ein|stellen ein|tragen ein|treten ein|wandern ein|ziehen fern|sehen fest|halten fest|legen fest|nehmen fest|stehen fest|stellen her|kommen her|stellen hin|fallen hin|gehen hin|legen hin|setzen hin|stellen hin|weisen los|fahren los|gehen los|lassen mit|arbeiten mit|bringen mit|fahren mit|gehen mit|kommen mit|machen mit|nehmen mit|teilen mit|wirken nach|ahmen nach|denken nach|fragen nach|geben nach|holen nach|kommen nach|lassen nach|schlagen nach|sehen statt|finden teil|haben teil|nehmen um|bringen um|drehen um|fallen um|gehen um|kehren um|steigen um|tauschen um|ziehen vor|bereiten vor|haben vor|kommen vor|lesen vor|machen vor|schlagen vor|stellen weg|bringen weg|fahren weg|gehen weg|laufen weg|nehmen weg|werfen weiter|bilden weiter|geben weiter|gehen weiter|machen wieder|sehen zu|bereiten zu|geben zu|hören zu|lassen zu|machen zu|nehmen zu|ordnen zu|sagen zu|schauen zu|sehen zu|stimmen zurecht|finden zurecht|kommen zurück|bringen zurück|fahren zurück|geben zurück|gehen zurück|kehren zurück|kommen zurück|legen zurück|rufen zurück|zahlen zusammen|arbeiten zusammen|brechen zusammen|fassen zusammen|hängen zusammen|kommen zusammen|leben zusammen|stellen leicht|fallen leicht|machen leicht|nehmen schwer|fallen schwer|machen schwer|nehmen sauber|machen kennen|lernen spazieren|gehen leid|tun weh|tun bereit|stellen bekannt|geben frei|haben frei|lassen gut|tun rad|fahren krank|schreiben klar|kommen dar|stellen ein|sehen herunter|laden hoch|laden heraus|finden heraus|fordern hinzu|fügen vorbei|kommen vorbei|gehen voraus|setzen entgegen|kommen gegenüber|stehen`;

      // Particles that are separable only inside a listed compound.
      const LEXICAL_PARTICLES = new Set(words('leicht schwer sauber kennen spazieren leid weh bereit bekannt frei gut rad krank klar fern fest'));
      const PREFIXES = new Set(words('ab an auf aus bei durch ein her hin los mit nach statt teil um vor weg weiter wieder zu zurecht zurück zusammen dar herunter hoch heraus hinzu vorbei voraus entgegen gegenüber').concat([...LEXICAL_PARTICLES]));
      const AUX = new Set(['sein', 'haben', 'werden', 'können', 'müssen', 'dürfen', 'sollen', 'wollen', 'mögen']);

      const FORMS = new Map();   // surface form -> [{inf, type}]
      const VERBS = new Map();   // infinitive -> {pret, part, sein}
      const SEP = new Set();     // "particle|infinitive"

      const addForm = (form, inf, type) => {
        const list = FORMS.get(form) || [];
        if (!list.some(e => e.inf === inf && e.type === type)) list.push({ inf, type });
        FORMS.set(form, list);
      };
      const stemOf = inf => inf.replace(/(e?)n$/, (m, e) => (e ? '' : ''));
      const needsE = st => /(d|t)$/.test(st) || /chn$/.test(st) || (/[^aeiouäöülrh][mn]$/.test(st) && !/(mm|nn)$/.test(st));
      const sibilant = st => /(s|ß|x|z)$/.test(st);
      const UMLAUT = { a: 'ä', o: 'ö', u: 'ü' };
      const umlaut = s => s.replace(/(au|a|o|u)(?!.*(au|a|o|u))/, m => m === 'au' ? 'äu' : UMLAUT[m]);

      function addPresent(inf, third, vowelChange) {
        const st = stemOf(inf);
        const e = needsE(st) ? 'e' : '';
        addForm(inf, inf, 'inf');
        addForm(st + 'e', inf, 'fin');
        addForm(st, inf, 'fin');                                // imperative
        if (/el$/.test(st)) addForm(st.slice(0, -2) + 'le', inf, 'fin');
        addForm(st + e + 't', inf, 'fin');
        addForm(st + (sibilant(st) ? 't' : e + 'st'), inf, 'fin');
        if (third && vowelChange) {
          addForm(third, inf, 'fin');
          // Stems ending in -t keep it: du hältst, giltst, rätst, trittst.
          const base = /t$/.test(st) ? third : third.replace(/t$/, '');
          addForm(/(s|ß|x|z)$/.test(base) ? base + 't' : base + 'st', inf, 'fin');
          if (/^(.*)(nimmt|gilt|bricht|spricht|trifft|hilft|wirft|stirbt|birgt|sticht|verdirbt|wirbt)$/.test(third)) addForm(third.replace(/t$/, ''), inf, 'fin'); // imperative: nimm, hilf
          if (/(gibt|sieht|liest|befiehlt|empfiehlt|stiehlt|isst|frisst|misst|vergisst)$/.test(third)) {
            addForm(third.replace(/(s?)t$/, (m, s) => s), inf, 'fin');
          }
        }
      }
      function addPreterite(inf, p, weakLike) {
        if (weakLike) { ['', 'st', 'n', 't'].forEach(end => addForm(p + end, inf, 'fin')); return; }
        const e = /(d|t|ß|s)$/.test(p);
        addForm(p, inf, 'fin');
        addForm(p + (/(s|ß)$/.test(p) ? 'est' : 'st'), inf, 'fin');
        if (/(d|t)$/.test(p)) addForm(p + 'est', inf, 'fin');
        addForm(p + (p.endsWith('ie') ? 'n' : 'en'), inf, 'fin');
        addForm(p + (e && !/(s|ß)$/.test(p) ? 'et' : 't'), inf, 'fin');
        const k = umlaut(p);
        if (k !== p) ['e', 'est', 'en', 'et'].forEach(end => addForm(k + end, inf, 'fin'));
      }
      function register(inf, data) {
        if (VERBS.has(inf)) return;
        VERBS.set(inf, data);
      }

      const strong = new Map();
      words(STRONG).forEach(row => {
        const [inf, third, pret, part, sein] = row.split('|');
        strong.set(inf, { third, pret, part, sein: sein === 's' });
      });
      strong.forEach((v, inf) => {
        const st = stemOf(inf);
        const pret = v.pret || st + (needsE(st) ? 'ete' : 'te');
        register(inf, { pret, part: v.part, sein: v.sein });
        addPresent(inf, v.third, Boolean(v.third));
        addPreterite(inf, pret, /te$/.test(pret) && /(nn|ch|and|sst)te$/.test(pret));
        if (!v.pret) addPreterite(inf, pret, true);
        addForm(v.part, inf, 'part');
      });
      Object.entries(IRREGULAR).forEach(([inf, [pres, past, part, pret, sein]]) => {
        register(inf, { pret, part: words(part)[0], sein: sein === 's' });
        addForm(inf, inf, 'inf');
        words(pres).concat(words(past)).forEach(f => addForm(f, inf, 'fin'));
        words(part).forEach(f => addForm(f, inf, 'part'));
      });

      const INSEP_PREFIX = /^(be|emp|ent|er|ge|miss|ver|zer|über|unter|um|wider|wieder)/;
      function weakData(inf, inseparable) {
        const st = stemOf(inf);
        const e = needsE(st) ? 'e' : '';
        const noGe = inseparable || /ieren$/.test(inf);
        return { st, e, pret: st + e + 'te', part: (noGe ? '' : 'ge') + st + e + 't' };
      }
      function registerWeak(inf, inseparable) {
        if (VERBS.has(inf) || IRREGULAR[inf]) return;
        const d = weakData(inf, inseparable);
        register(inf, { pret: d.pret, part: d.part, sein: false });
        addPresent(inf, '', false);
        addPreterite(inf, d.pret, true);
        addForm(d.part, inf, 'part');
      }
      words(WEAK).forEach(inf => registerWeak(inf, false));

      words(INSEPARABLE).forEach(inf => {
        if (strong.has(inf) || VERBS.has(inf)) return;
        if (inf === 'verwenden') { registerWeak(inf, true); return; }
        const m = inf.match(INSEP_PREFIX);
        const base = m && inf.slice(m[0].length);
        const b = base && strong.get(base);
        if (!b) { registerWeak(inf, Boolean(m)); return; }
        const prefix = m[0];
        const pret = prefix + (b.pret || weakData(base).pret);
        const part = prefix + b.part.replace(/^ge/, '');
        register(inf, { pret, part, sein: false });
        addPresent(inf, b.third ? prefix + b.third : '', Boolean(b.third));
        addPreterite(inf, pret, /(nn|ch|and|sst)te$/.test(pret));
        addForm(part, inf, 'part');
      });

      // Common second forms of verbs that are both weak and strong.
      [['hängte', 'hängen'], ['hängten', 'hängen'], ['gehängt', 'hängen'], ['erschrickt', 'erschrecken'], ['erschrak', 'erschrecken']]
        .forEach(([form, inf]) => addForm(form, inf, form.startsWith('ge') ? 'part' : 'fin'));

      words(SEPARABLE).forEach(row => {
        const [particle, base] = row.split('|');
        SEP.add(row);
        if (!VERBS.has(base)) registerWeak(base, false);
      });

      // Participles whose auxiliary differs from the base verb.
      const SEIN_COMPOUNDS = new Set(words('auf|stehen ein|schlafen auf|wachen um|ziehen ein|ziehen aus|ziehen mit|kommen an|kommen leicht|fallen schwer|fallen auf|wachsen aus|wandern ein|wandern'));
      const HABEN_COMPOUNDS = new Set(words('an|fangen an|rufen an|ziehen an|nehmen teil|nehmen ab|holen'));

      function principalParts(inf, particle, sein) {
        const v = VERBS.get(inf);
        if (!v) return '';
        const key = particle ? `${particle}|${inf}` : '';
        const isSein = sein ?? (SEIN_COMPOUNDS.has(key) || (v.sein && !HABEN_COMPOUNDS.has(key)));
        const pret = particle ? `${v.pret} ${particle}` : v.pret;
        const part = (particle || '') + (particle === 'spazieren' ? ' ' : '') + v.part;
        return `(${pret}, ${isSein ? 'ist ' : ''}${part})`;
      }

      // ---- Adjectives ---------------------------------------------------------
      const ADJECTIVES = new Set(words(`abhängig ähnlich aktiv alt angenehm arm aufmerksam ausführlich bekannt beliebt bequem bereit berühmt besonder billig bitter blau blass breit bunt dankbar deutlich deutsch dick dicht dumm dunkel dünn eben echt ehrlich eigen einfach einsam eng ernst fähig falsch faul fein fertig fest fett feucht flach fleißig frei fremd frisch froh früh ganz geeignet gefährlich gelb gemeinsam genau gerade gering gern gesund gewöhnlich glatt gleich glücklich grau groß grün günstig gut hart häufig heiß heiter hell herzlich hoch höflich hübsch jung kalt kaputt klar klein klug knapp komisch kompliziert krank kurz lang langsam langweilig laut lecker leer leicht leise lieb links lustig mager mild möglich müde mutig nah nass natürlich neidisch nett neu neugierig niedrig normal nötig nützlich offen öffentlich ordentlich passend perfekt persönlich plötzlich praktisch pünktlich rasch rau rechtzeitig reich reif rein richtig roh rot rücksichtslos ruhig rund sanft satt sauber sauer scharf schick schlank schlau schlecht schlimm schmal schmutzig schnell schön schrecklich schwach schwarz schwer schwierig selbstständig selten seltsam sicher sichtbar spät spannend sparsam spitz stark steil still stolz streng süchtig süß tapfer teuer tief toll tot traurig treu trocken typisch übel üblich unterschiedlich verantwortlich verbunden verliebt verschieden verwandt voll vollständig vorsichtig wach wahr warm weich weise weiß weit wenig wertvoll wichtig wild wirklich wunderbar zart zärtlich zahlreich zufrieden zuständig`));
      const IRREGULAR_DEGREE = {
        gut: ['besser', 'best'], viel: ['mehr', 'meist'], hoch: ['höher', 'höchst'], nah: ['näher', 'nächst'],
        groß: ['größer', 'größt'], gern: ['lieber', 'liebst']
      };
      const UMLAUT_DEGREE = new Set(words('alt arm dumm hart jung kalt klug krank kurz lang rot scharf schwach schwarz stark warm'));
      const ENDING = /(en|em|er|es|e)$/;
      const DEGREE_INDEX = new Map();
      Object.entries(IRREGULAR_DEGREE).forEach(([adj, [comp, sup]]) => {
        DEGREE_INDEX.set(comp, [adj, 'comparative']); DEGREE_INDEX.set(sup, [adj, 'superlative']);
      });
      ADJECTIVES.forEach(adj => {
        if (IRREGULAR_DEGREE[adj]) return;
        const st = UMLAUT_DEGREE.has(adj) ? umlaut(adj) : adj;
        const base = /(el)$/.test(st) ? st.slice(0, -2) + 'l' : (/euer$/.test(st) ? st.slice(0, -2) + 'r' : st);
        DEGREE_INDEX.set(base + 'er', [adj, 'comparative']);
        DEGREE_INDEX.set(st + (/(d|t|s|ß|z|x|sch)$/.test(st) ? 'est' : 'st'), [adj, 'superlative']);
      });

      function adjectiveLemma(surface) {
        const w = lc(surface);
        if (ADJECTIVES.has(w)) return { lemma: w, degree: '' };
        const special = { hoh: 'hoch', dunkl: 'dunkel', teur: 'teuer' };
        const stripped = ENDING.test(w) ? w.replace(ENDING, '') : null;
        if (stripped) {
          if (ADJECTIVES.has(stripped)) return { lemma: stripped, degree: '' };
          if (special[stripped]) return { lemma: special[stripped], degree: '' };
          if (ADJECTIVES.has(stripped + 'e')) return { lemma: stripped + 'e', degree: '' };
        }
        for (const form of [stripped, w]) {
          if (form && DEGREE_INDEX.has(form)) {
            const [lemma, degree] = DEGREE_INDEX.get(form);
            return { lemma, degree };
          }
        }
        return null;
      }

      // ---- Government (Rektion) -----------------------------------------------
      const AKK = 'Akkusativ', DAT = 'Dativ';
      const VERB_PREPS = {
        'abhängen': [['von', DAT]], 'achten': [['auf', AKK]], 'anfangen': [['mit', DAT]], 'ankommen': [['auf', AKK]],
        'antworten': [['auf', AKK]], 'arbeiten': [['an', DAT]], 'aufhören': [['mit', DAT]], 'aufpassen': [['auf', AKK]],
        'beginnen': [['mit', DAT]], 'beitragen': [['zu', DAT]], 'bestehen': [['aus', DAT], ['auf', DAT]], 'bitten': [['um', AKK]],
        'danken': [['für', AKK]], 'denken': [['an', AKK]], 'fragen': [['nach', DAT]], 'führen': [['zu', DAT]],
        'gehören': [['zu', DAT]], 'glauben': [['an', AKK]], 'gratulieren': [['zu', DAT]], 'helfen': [['bei', DAT]],
        'hoffen': [['auf', AKK]], 'leiden': [['unter', DAT], ['an', DAT]], 'nachdenken': [['über', AKK]],
        'rechnen': [['mit', DAT]], 'sprechen': [['über', AKK], ['mit', DAT]], 'sterben': [['an', DAT]],
        'suchen': [['nach', DAT]], 'teilnehmen': [['an', DAT]], 'träumen': [['von', DAT]], 'verzichten': [['auf', AKK]],
        'warnen': [['vor', DAT]], 'warten': [['auf', AKK]], 'zweifeln': [['an', DAT]]
      };
      // Verbs used reflexively; an entry also applies only with a reflexive pronoun.
      const REFLEXIVE = {
        'ärgern': [['über', AKK]], 'aufregen': [['über', AKK]], 'ausruhen': [], 'aussprechen': [['gegen', AKK], ['für', AKK]],
        'bedanken': [['für', AKK], ['bei', DAT]], 'beeilen': [], 'befinden': [], 'bemühen': [['um', AKK]],
        'beschäftigen': [['mit', DAT]], 'beschweren': [['über', AKK], ['bei', DAT]], 'bewerben': [['um', AKK], ['bei', DAT]],
        'beziehen': [['auf', AKK]], 'einigen': [['auf', AKK]], 'entscheiden': [['für', AKK], ['gegen', AKK]],
        'entschuldigen': [['bei', DAT], ['für', AKK]], 'entspannen': [], 'erholen': [['von', DAT]],
        'erinnern': [['an', AKK]], 'erkälten': [], 'erkundigen': [['nach', DAT]], 'freuen': [['auf', AKK], ['über', AKK]],
        'fühlen': [], 'fürchten': [['vor', DAT]], 'gewöhnen': [['an', AKK]], 'interessieren': [['für', AKK]],
        'irren': [], 'konzentrieren': [['auf', AKK]], 'kümmern': [['um', AKK]], 'lohnen': [], 'melden': [['bei', DAT]],
        'organisieren': [], 'sehnen': [['nach', DAT]], 'streiten': [['mit', DAT], ['über', AKK]], 'treffen': [['mit', DAT]],
        'trennen': [['von', DAT]], 'unterhalten': [['mit', DAT], ['über', AKK]], 'verabschieden': [['von', DAT]],
        'verlassen': [['auf', AKK]], 'verlieben': [['in', AKK]], 'verspäten': [], 'vorbereiten': [['auf', AKK]],
        'vorstellen': [], 'weigern': [], 'wundern': [['über', AKK]]
      };
      const ADJ_PREPS = {
        abhängig: ['von', DAT], angewiesen: ['auf', AKK], begeistert: ['von', DAT], befreundet: ['mit', DAT],
        bekannt: ['für', AKK], beliebt: ['bei', DAT], beschäftigt: ['mit', DAT], bereit: ['zu', DAT],
        einverstanden: ['mit', DAT], enttäuscht: ['von', DAT], fähig: ['zu', DAT], geeignet: ['für', AKK],
        gespannt: ['auf', AKK], gewöhnt: ['an', AKK], interessiert: ['an', DAT], neidisch: ['auf', AKK],
        reich: ['an', DAT], stolz: ['auf', AKK], süchtig: ['nach', DAT], überzeugt: ['von', DAT],
        verantwortlich: ['für', AKK], verbunden: ['mit', DAT], verheiratet: ['mit', DAT], verliebt: ['in', AKK],
        verwandt: ['mit', DAT], zufrieden: ['mit', DAT], zuständig: ['für', AKK]
      };
      const PREP_FORMS = {
        an: 'an am ans daran woran', auf: 'auf aufs darauf worauf', aus: 'aus daraus woraus', bei: 'bei beim dabei wobei',
        für: 'für fürs dafür wofür', gegen: 'gegen dagegen wogegen', in: 'in im ins darin worin',
        mit: 'mit damit womit miteinander', nach: 'nach danach wonach', über: 'über übers darüber worüber',
        um: 'um ums darum worum', unter: 'unter darunter worunter', von: 'von vom davon wovon voneinander',
        vor: 'vor davor wovor', zu: 'zu zum zur dazu wozu zueinander'
      };
      const PREP_OF = new Map();
      Object.entries(PREP_FORMS).forEach(([prep, forms]) => words(forms).forEach(f => PREP_OF.set(f, prep)));

      const formula = (lemma, [prep, kase]) => `${lemma} ${prep} + ${kase}`;
      const DATIVE_PARTICLE_VERBS = new Set(words('leichtfallen schwerfallen leidtun wehtun guttun'));
      const DATIVE_PRONOUNS = new Set(words('mir dir ihm ihr uns euch ihnen jemandem'));
      const OBJECT_PRONOUNS = new Set(words('mich dich ihn sie es uns euch mir dir ihm ihr ihnen etwas jemanden jemandem'));
      // Words that look like a verb form but usually are not one.
      const HOMOGRAPHS = new Set(words('bitte danke meine meinen sein einen weiter recht morgen acht richtig sieben'));

      // ---- Sentence model -----------------------------------------------------
      const BOUNDARY = /[,;:.!?()„“”"«»–—]/;
      const COORD = new Set(words('und oder aber sondern denn als wie'));
      const SUBORDINATE = new Set(words('dass weil wenn ob als nachdem bevor obwohl damit während bis seit seitdem sobald solange indem da falls der die das den dem deren dessen wer was wo wie welche welcher welches'));
      const FIXED = [['ab', 'und', 'zu'], ['nach', 'und', 'nach'], ['nach', 'wie', 'vor'], ['hin', 'und', 'her'], ['auf', 'und', 'ab'], ['an', 'und', 'für']];

      function parse(sentence) {
        const out = [];
        let clause = 0, pending = false;
        for (const tok of tokenizeGermanSentence(String(sentence || ''))) {
          if (tok.type === 'sep') { if (BOUNDARY.test(tok.text)) pending = true; continue; }
          if (pending && out.length) clause++;
          pending = false;
          out.push({ text: tok.text, low: lc(tok.text), i: out.length, clause, cap: /^[A-ZÄÖÜ]/.test(tok.text) });
        }
        return out;
      }

      const couldBeVerb = w => !w.cap || w.i === 0;
      const verbEntries = w => (w && couldBeVerb(w) ? FORMS.get(w.low) || [] : []);

      // Splits a one-word form such as "leichtfällt", "aufgestanden" or "anzurufen".
      function splitSeparable(low) {
        for (const particle of PREFIXES) {
          if (!low.startsWith(particle) || low.length <= particle.length + 1) continue;
          const rest = low.slice(particle.length);
          const list = FORMS.get(rest) || [];
          const hit = list.find(e => SEP.has(`${particle}|${e.inf}`));
          if (hit) return { particle, inf: hit.inf, type: hit.type };
          if (rest.startsWith('zu')) {
            const z = rest.slice(2);
            if (SEP.has(`${particle}|${z}`)) return { particle, inf: z, type: 'zu' };
          }
        }
        return null;
      }

      function inFixedExpression(list, i) {
        return FIXED.some(seq => seq.some((part, offset) =>
          list[i].low === part && seq.every((p, k) => list[i - offset + k]?.low === p)));
      }

      // Finds the verb that a detached particle (or the particle before a participle) belongs to.
      function verbForParticle(list, p) {
        const particle = list[p].low;
        if (!PREFIXES.has(particle) || (list[p].cap && p !== 0) || inFixedExpression(list, p)) return null;

        // "leicht gefallen", "teil genommen": particle written apart, directly before the verb.
        const next = list[p + 1];
        if (next && next.clause === list[p].clause && LEXICAL_PARTICLES.has(particle)) {
          const e = verbEntries(next).find(x => (x.type === 'inf' || x.type === 'part') && SEP.has(`${particle}|${x.inf}`));
          if (e) return { v: next.i, inf: e.inf, listed: true };
        }
        const finalInClause = !next || next.clause !== list[p].clause || COORD.has(next.low);
        if (!finalInClause) return null;

        // Search the own clause backwards; a clause without a verb (after a relative
        // clause) continues in the nearest earlier main clause.
        const clauses = [list[p].clause];
        for (let c = list[p].clause - 1; c >= 0; c--) {
          const first = list.find(w => w.clause === c);
          if (!SUBORDINATE.has(first.low)) clauses.push(c);
        }
        for (const c of clauses) {
          let fallback = null, sawVerb = false;
          for (let i = p - 1; i >= 0; i--) {
            const w = list[i];
            if (w.clause !== c) continue;
            const finite = verbEntries(w).filter(x => x.type === 'fin' || x.type === 'inf');
            if (!finite.length) continue;
            sawVerb = true;
            const listed = finite.find(x => SEP.has(`${particle}|${x.inf}`));
            if (listed) return { v: i, inf: listed.inf, listed: true };
            const open = finite.find(x => !AUX.has(x.inf));
            if (open && !fallback && !LEXICAL_PARTICLES.has(particle) && !isDeterminer(list, i)) fallback = { v: i, inf: open.inf, listed: false };
          }
          if (fallback) return fallback;
          if (sawVerb) return null;
        }
        return null;
      }

      const isDeterminer = (list, i) => /^(meine|deine|seine|ihre|unsere|eure|eine|keine)[nmrs]?$/.test(list[i].low)
        && Boolean(list[i + 1]) && (list[i + 1].cap || Boolean(adjectiveLemma(list[i + 1].low)));

      function reflexivePronoun(list, clause) {
        const inClause = list.filter(w => w.clause === clause);
        const has = x => inClause.some(w => w.low === x);
        return inClause.find(w => w.low === 'sich'
          || (w.low === 'mich' && has('ich')) || (w.low === 'dich' && has('du'))
          || (w.low === 'uns' && has('wir')) || (w.low === 'euch' && has('ihr'))) || null;
      }

      const hasDative = (list, clause) => list.some(w => w.clause === clause
        && /^(mir|dir|ihm|ihnen|uns|euch|jemandem|jedem|vielen|allen|niemandem|dem|den|einem|einer|meinem|meiner|deinem|seinem|seiner|ihrem|ihrer|unserem|unseren|diesem|diesen)$/.test(w.low))
        || list.some(w => w.clause === clause && w.low === 'ihr');

      // "Rad fahren" is spelled as two words; other particle verbs are written together.
      const verbName = (particle, inf) => (particle === 'rad' ? `Rad ${inf}` : `${particle}·${inf}`);

      function buildVerbUnit(list, v, particle, inf, listed, surfaceIdx) {
        const verb = list[v];
        const clause = verb.clause;
        let lemma = (particle || '') + inf;
        const companions = [];
        let confidence = listed || !particle ? 'high' : 'medium';

        const pronoun = reflexivePronoun(list, clause);
        const reflexive = Boolean(pronoun) && Object.prototype.hasOwnProperty.call(REFLEXIVE, lemma);
        if (particle && (particle === 'leicht' || particle === 'schwer') && inf === 'fallen' && !hasDative(list, clause)) confidence = 'medium';

        if (particle) {
          const p = list.find(w => w.clause === clause && w.low === particle)
            || [...list].reverse().find(w => w.low === particle);
          if (p && p.i !== surfaceIdx) companions.push(p.text);
          if (v !== surfaceIdx) companions.push(verb.text);
        }
        if (reflexive && pronoun.i !== surfaceIdx) companions.push(pronoun.text);

        const options = (reflexive && REFLEXIVE[lemma]?.length ? REFLEXIVE[lemma] : VERB_PREPS[lemma]) || [];
        let rektion = '';
        const sich = reflexive ? 'sich ' : '';
        for (const opt of options) {
          const prep = list.find(w => PREP_OF.get(w.low) === opt[0] && w.i !== surfaceIdx && w.low !== particle);
          if (!prep) continue;
          rektion = formula(sich + lemma, opt);
          companions.push(prep.text);
          break;
        }

        if (DATIVE_PARTICLE_VERBS.has(lemma) && !rektion) rektion = `jemandem (Dativ) ${particle}·${inf}`;

        const hasAux = entry => list.some(w => w.clause === clause && verbEntries(w).some(e => e.inf === entry && e.type === 'fin'));
        const sein = particle ? undefined : VERBS.get(inf)?.sein;
        const display = `${sich}${particle ? verbName(particle, inf) : inf} ${principalParts(inf, particle, sein)}`.trim();
        return {
          kind: particle ? 'separable' : (reflexive ? 'reflexive' : 'verb'),
          lemma, particle: particle || '', reflexive, baseForm: display, rektion,
          companions: [...new Set(companions)], confidence, aux: hasAux('haben') || hasAux('sein')
        };
      }

      // Chooses between readings such as "gefallen" (fallen/gefallen) or "gehört" (hören/gehören).
      function chooseEntry(list, w, entries) {
        const auxes = new Set();
        list.filter(x => x.clause === w.clause && x.i !== w.i)
          .forEach(x => verbEntries(x).forEach(e => { if (e.type === 'fin' && (e.inf === 'haben' || e.inf === 'sein' || e.inf === 'werden')) auxes.add(e.inf); }));
        const participles = entries.filter(e => e.type === 'part');
        const others = entries.filter(e => e.type !== 'part');
        if (participles.length && auxes.size) {
          const match = participles.find(e => auxes.has('werden') || auxes.has(VERBS.get(e.inf)?.sein ? 'sein' : 'haben'));
          if (match) return { entry: match, sure: true };
        }
        const pool = others.length ? others : participles;
        return { entry: pool[0], sure: new Set(entries.map(e => e.inf)).size === 1 || (others.length === 1 && !auxes.size) };
      }

      /** Lexical unit that the word at position wordIdx of the sentence belongs to, or null. */
      function analyzeWord(sentence, wordIdx) {
        const list = parse(sentence);
        const w = list[wordIdx];
        if (!w) return null;

        // 1) A detached particle.
        const own = verbForParticle(list, w.i);
        if (own) return buildVerbUnit(list, own.v, w.low, own.inf, own.listed, w.i);

        // 2) A verb whose particle stands elsewhere in the sentence.
        for (const p of list) {
          if (p.i === w.i || !PREFIXES.has(p.low)) continue;
          const found = verbForParticle(list, p.i);
          if (found && found.v === w.i) return buildVerbUnit(list, w.i, p.low, found.inf, found.listed, w.i);
        }

        // 3) Reflexive pronoun: resolve the verb it belongs to.
        if (/^(sich|mich|dich|uns|euch)$/.test(w.low) && reflexivePronoun(list, w.clause)?.i === w.i) {
          for (const x of list) {
            if (x.clause !== w.clause || x.i === w.i || !verbEntries(x).length) continue;
            const unit = analyzeWord(sentence, x.i);
            if (unit && unit.reflexive) {
              return { ...unit, companions: [...new Set([x.text, ...unit.companions.filter(c => c !== w.text)])] };
            }
          }
          return null;
        }

        // 4) One-word separable form. An adjective reading wins when both are possible.
        if (couldBeVerb(w) && !FORMS.has(w.low)) {
          const split = splitSeparable(w.low);
          if (split) return buildVerbUnit(list, w.i, split.particle, split.inf, true, w.i);
        }

        // 5) Simple verb form. Capitalized words are nouns, and a word before a noun
        //    that also reads as an adjective is treated as an adjective.
        const entries = verbEntries(w);
        const adj = !w.cap || w.i === 0 ? adjectiveLemma(w.low) : null;
        const attributive = adj && list[w.i + 1]?.cap;
        if (entries.length && !attributive && !isDeterminer(list, w.i)) {
          const { entry, sure } = chooseEntry(list, w, entries);
          const unit = buildVerbUnit(list, w.i, '', entry.inf, true, w.i);
          // A capital at the start of a sentence may be a noun ("Reise ...").
          const startsAsNoun = w.i === 0 && w.cap && !SUBJECTS.has(list[1]?.low) && list[1]?.low !== 'sich';
          if (!sure || adj || startsAsNoun || HOMOGRAPHS.has(w.low)) unit.confidence = 'medium';
          return unit;
        }

        // 6) Adjective: declension, comparison and government.
        if (adj) {
          const gov = ADJ_PREPS[adj.lemma];
          const prep = gov && list.find(x => PREP_OF.get(x.low) === gov[0]);
          return {
            kind: 'adjective', lemma: adj.lemma, particle: '', reflexive: false, baseForm: adj.lemma,
            degree: adj.degree, rektion: prep ? formula(adj.lemma, gov) : '',
            companions: prep ? [prep.text] : [], confidence: 'medium'
          };
        }
        return null;
      }

      // ---- Phrases ------------------------------------------------------------
      const SUBJECTS = new Set(words('ich du er sie es wir ihr man'));
      const FILLERS = new Set(words('sehr nicht auch sind ist sehr ganz so immer noch schon sehr miteinander etwas jemandem jemanden jemand'));
      const COPULAS = new Set(['sein', 'werden', 'bleiben']);

      /** Dictionary form of a selected expression, or null when it cannot be derived safely. */
      function analyzePhrase(phrase, sentence) {
        const parts = parse(phrase).map((w, i) => ({ ...w, i, clause: 0 }));
        if (parts.length < 2) return null;
        parts.forEach((w, i) => { if (i === 0 && w.cap && !FORMS.has(w.low) && !SUBJECTS.has(w.low)) w.i = -1; });
        const context = lc(sentence || phrase);
        const entriesOf = w => (w.cap && w.i !== 0 ? [] : FORMS.get(w.low) || []);
        const prepIn = gov => words(context.replace(/[^\p{L}\s]/gu, ' ')).some(x => PREP_OF.get(x) === gov[0]);
        const asPhrase = (baseForm, rektion, confidence) => ({ kind: 'phrase', lemma: baseForm.replace(/·/g, ''), baseForm, rektion, confidence });

        // "ist eng verbunden" / "eng verbunden sein" / "sind eng miteinander verbunden"
        const copulaIdx = parts.findIndex(w => entriesOf(w).some(e => COPULAS.has(e.inf) && e.type !== 'part'));
        const headIdx = parts.map((w, i) => (!w.cap && ADJ_PREPS[w.low] ? i : -1)).reduce((a, b) => Math.max(a, b), -1);
        if (copulaIdx >= 0 && headIdx >= 0) {
          const copula = entriesOf(parts[copulaIdx]).find(e => COPULAS.has(e.inf)).inf;
          const head = parts[headIdx].low;
          const kept = [];
          const gov = ADJ_PREPS[head];
          let safe = true, inObject = false;
          parts.forEach((w, i) => {
            if (i === copulaIdx) return;
            if (i === headIdx) { kept.push(w.low); inObject = false; return; }
            if (PREP_OF.get(w.low) === gov[0]) { inObject = w.low === gov[0]; return; }
            if (inObject) {                       // "mit der Natur": the object is not part of the entry
              if (w.cap || OBJECT_PRONOUNS.has(w.low)) inObject = false;
              return;
            }
            if (SUBJECTS.has(w.low) || FILLERS.has(w.low) || DATIVE_PRONOUNS.has(w.low)) return;
            if (!w.cap && ADJECTIVES.has(w.low)) kept.push(w.low);
            else if (i > copulaIdx || i > headIdx) safe = false;   // words we cannot place
            else if (!w.cap && !/^(der|die|das|diese[rs]?|beide[n]?|alle)$/.test(w.low)) safe = false;
          });
          if (!safe) return null;
          return asPhrase(`${kept.join(' ')} ${copula}`, formula(`${head} ${copula}`, gov), 'high');
        }

        // "zufrieden mit", "stolz auf"
        const tail = parts[parts.length - 1];
        const adjHead = parts[parts.length - 2];
        if (copulaIdx < 0 && ADJ_PREPS[adjHead.low]?.[0] === tail.low && parts.slice(0, -2).every(w => FILLERS.has(w.low) || ADJECTIVES.has(w.low))) {
          return asPhrase(parts.map(w => w.low).join(' '), formula(adjHead.low, ADJ_PREPS[adjHead.low]), 'high');
        }

        // "eng verbunden" inside "... ist eng verbunden": supply the copula from the sentence.
        const predicate = parts[parts.length - 1].low;
        if (copulaIdx < 0 && ADJ_PREPS[predicate] && parts.slice(0, -1).every(w => !w.cap && (ADJECTIVES.has(w.low) || FILLERS.has(w.low)))) {
          const copulas = new Set(parse(sentence || '').flatMap(w => entriesOf(w)
            .filter(e => COPULAS.has(e.inf) && e.type !== 'part').map(e => e.inf)));
          if (copulas.size !== 1) return null;
          const [copula] = copulas;
          const kept = parts.filter(w => ADJECTIVES.has(w.low)).map(w => w.low);
          return asPhrase(`${kept.join(' ')} ${copula}`, formula(`${predicate} ${copula}`, ADJ_PREPS[predicate]), 'high');
        }

        // Verb expressions: move the main verb to the end in its infinitive.
        const candidates = parts.map((w, i) => {
          const split = !w.cap && !FORMS.has(w.low) && !ADJECTIVES.has(w.low) ? splitSeparable(w.low) : null;
          return { w, i, split, e: split ? [split] : entriesOf(w).filter(e => !AUX.has(e.inf)) };
        }).filter(c => c.e.length && !isDeterminer(parts, c.i) && !HOMOGRAPHS.has(c.w.low));
        const last = parts[parts.length - 1];
        // "... zu tun haben" already is a dictionary form.
        const endsInAux = entriesOf(last).some(e => e.type === 'inf' && AUX.has(e.inf));
        if (endsInAux) return asPhrase(parts.map(w => w.text).join(' '), '', 'medium');
        if (!candidates.length) return null;
        const main = candidates[candidates.length - 1];
        let entry = main.e.find(e => e.type === 'inf') || main.e[0];

        let particleIdx = -1;
        const prevIdx = main.i - 1;
        for (const e of [entry, ...main.e]) {
          if (main.split) break;
          if (last.i !== main.i && PREFIXES.has(last.low) && SEP.has(`${last.low}|${e.inf}`)) particleIdx = parts.length - 1;
          else if (prevIdx >= 0 && LEXICAL_PARTICLES.has(parts[prevIdx].low) && SEP.has(`${parts[prevIdx].low}|${e.inf}`)) particleIdx = prevIdx;
          if (particleIdx >= 0) { entry = e; break; }
        }
        const inf = entry.inf;
        const particle = main.split ? main.split.particle : (particleIdx >= 0 ? parts[particleIdx].low : '');
        const lemma = particle + inf;

        // The selection may hold only part of a separable verb ("nimmt an" ... "teil").
        const all = sentence ? parse(sentence) : [];
        if (!main.split && all.length > parts.length) {
          const start = all.findIndex((_, k) => parts.every((p, j) => all[k + j]?.low === p.low));
          const unit = start >= 0 ? analyzeWord(sentence, start + main.i) : null;
          if (unit?.particle && unit.particle !== particle && unit.confidence === 'high') {
            const prep = unit.rektion.match(/ (\S+) \+ /)?.[1];
            const tailPrep = prep && last.low === prep ? ` ${prep}` : '';
            return asPhrase(`${unit.reflexive ? 'sich ' : ''}${unit.particle}·${unit.lemma.slice(unit.particle.length)}${tailPrep}`, unit.rektion, unit.confidence);
          }
        }

        const reflexive = parts.some(w => w.low === 'sich') || (Object.prototype.hasOwnProperty.call(REFLEXIVE, lemma)
          && parts.some(w => /^(mich|dich|uns|euch)$/.test(w.low)));
        const govList = (reflexive && REFLEXIVE[lemma]?.length ? REFLEXIVE[lemma] : VERB_PREPS[lemma]) || [];
        const gov = govList.find(g => parts.some(w => PREP_OF.get(w.low) === g[0] && w.i !== particleIdx))
          || govList.find(prepIn);

        const endsWithInfinitive = main.i === parts.length - 1 && entry.type === 'inf';
        // A noun or article before a finite verb may be the subject: leave that to the AI.
        if (!endsWithInfinitive && parts.slice(0, main.i).some(w => w.cap || /^(der|die|das|ein|eine)$/.test(w.low))) return null;

        const trailingPrep = gov && parts.length > 1 && PREP_OF.get(last.low) === gov[0] && last.low === gov[0] && last.i !== main.i;
        const rest = parts.filter((w, i) => {
          if (i === main.i || i === particleIdx) return false;
          if (DATIVE_PARTICLE_VERBS.has(lemma) && DATIVE_PRONOUNS.has(w.low)) return false;
          if (SUBJECTS.has(w.low) && i < parts.length - 1) return false;
          if (/^(sich|mich|dich|uns|euch)$/.test(w.low) && reflexive) return false;
          if (trailingPrep && i === parts.length - 1) return false;
          if (i < main.i && entriesOf(w).some(e => AUX.has(e.inf))) return false;
          if (i > main.i && entriesOf(w).some(e => AUX.has(e.inf)) && entry.type === 'part') return false;
          return true;
        }).map(w => w.text);
        const sich = reflexive ? 'sich ' : '';
        const verbText = particle ? verbName(particle, inf) : inf;
        const baseForm = `${sich}${rest.length ? rest.join(' ') + ' ' : ''}${verbText}${trailingPrep ? ' ' + gov[0] : ''}`;
        const plain = rest.every(x => { const l = lc(x); return PREP_OF.has(l) || ADJECTIVES.has(l); });
        const dative = DATIVE_PARTICLE_VERBS.has(lemma) ? `jemandem (Dativ) ${verbText}` : '';
        return asPhrase(baseForm, gov ? formula(sich + lemma, gov) : dative, plain && (particle || reflexive || gov) ? 'high' : 'medium');
      }

      // ---- Reconciliation with AI / cached answers ----------------------------
      const core = s => lc(s).replace(/·/g, '').replace(/\([^)]*\)/g, ' ').replace(/[^\p{L}\s]/gu, ' ').replace(/\s+/g, ' ').trim();

      /** True when a high-confidence local lemma is missing from an answer's base form. */
      function conflicts(unit, baseForm) {
        if (!unit || unit.confidence !== 'high' || !baseForm) return false;
        const given = core(baseForm);
        if (unit.kind === 'separable' || unit.kind === 'reflexive') {
          return !(given.split(' ').includes(unit.lemma) || given.replace(/ /g, '').includes(unit.lemma));
        }
        if (unit.kind === 'phrase') {
          const have = new Set(given.split(' '));
          return core(unit.baseForm).split(' ').filter(x => !PREP_OF.has(x) && x !== 'sich')
            .some(x => !have.has(x) && !given.replace(/ /g, '').includes(x));
        }
        return false;
      }

      /** Returns a corrected copy of an analysis; the input object is not modified. */
      function reconcile(analysis, unit, surface) {
        if (!analysis || !unit) return analysis;
        const out = { ...analysis };
        const unlemmatized = unit.confidence === 'high' && unit.kind === 'verb'
          && core(out.baseForm) === lc(surface) && unit.lemma !== lc(surface);
        if (conflicts(unit, out.baseForm) || unlemmatized) {
          out.baseForm = unit.baseForm;
          if (unit.kind !== 'phrase') out.partOfSpeech = unit.particle ? 'თავსართმოცილებადი ზმნა' : 'ზმნა';
          out.article = '';
          out.lemmaCorrected = true;
        }
        if (unit.confidence === 'high') {
          if (!out.rektion && unit.rektion) out.rektion = unit.rektion;
          const companions = new Set([...(out.companionSurface || []), ...(unit.companions || [])]);
          companions.delete(surface);
          out.companionSurface = [...companions].slice(0, 4);
        }
        return out;
      }

      return { analyzeWord, analyzePhrase, adjectiveLemma, reconcile, conflicts, forms: FORMS, verbs: VERBS, separable: SEP };
    })();
