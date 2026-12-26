import { Rudel, GEBURT } from './modell.js';
import { BAU, LICHTUNG, RUNDWEG, SOMMERPLATZ, boden } from './gelaende.js';
import { Rudelleben, SCHRITT, TRAB, auf, punkt } from './verhalten.js';

// Runa kommt in Jahr 1 am Tag der Geburt zur Welt. Ihr Alter bestimmt den Tag jedes Kapitels.
const GEBOREN = GEBURT - 1;

/** Rudel für ein Kapitel. Runas Eltern heißen Ylva und Arik. */
function buehne(alter, { eltern = true, geschwister = 4, neue = 0, falk = false, eigene = 0 } = {})
{
    const r = new Rudel(5, 1);
    r.zeit = GEBOREN + alter;
    const wer = (name, geschlecht, geboren, mehr) => r.neuerWolf({ name, geschlecht, geboren, ...mehr });
    let mutter, vater;
    if (eltern) {
        mutter = wer('Ylva', 'w', GEBOREN - 3 * 365, { eltern: true });
        vater = wer('Arik', 'm', GEBOREN - 4 * 365, { eltern: true });
        if (alter < 300) wer('Tara', 'w', GEBOREN - 365, { mutter, vater });
    }
    const runa = wer('Runa', 'w', GEBOREN, { mutter, vater, eltern: eigene > 0 });
    for (let i = 0; i < geschwister; i++) wer(['Finn', 'Lumi', 'Ole', 'Bosse'][i], i === 1 ? 'w' : 'm', GEBOREN, { mutter, vater });
    for (let i = 0; i < neue; i++) wer(['Jola', 'Milo', 'Kaja', 'Piet'][i], i % 2 ? 'm' : 'w', GEBOREN + 365, { mutter, vater });
    if (falk) {
        const f = wer('Falk', 'm', GEBOREN - 200, { eltern: eigene > 0 });
        for (let i = 0; i < eigene; i++) wer(['Alma', 'Levi', 'Svea', 'Nilo', 'Mira'][i], i % 2 ? 'm' : 'w', GEBOREN + 730, { mutter: runa, vater: f });
    }
    return r;
}

const setze = (k, p, dir = 0) => { Object.assign(k.p, { x: p.x, z: p.z, y: boden(p.x, p.z) }); Object.assign(k, { dir, v: 0, wege: [], h: {} }); };

/** Kapitel: Name, Alter als Text, Tag, Tageszeit, Bühne und Ablauf. Der Ablauf bekommt das Rudelleben und Runa. */
export const KAPITEL = [
    {
        name: 'Geburt', alter: 1, text: '1 Tag alt', tageszeit: 'daemmerung', buehne: () => buehne(1),
        *ablauf(l, runa, alle) {
            l.kamera = { fest: { x: -11.7, y: 1.15, z: -1.7 }, ziel: { x: -12.6, y: 0.22, z: -5.4 } };
            l.text = 'Anfang Mai, in einer Höhle im Sandhügel: Runa wird geboren. Sie wiegt kaum ein Pfund, ist blind und taub.';
            yield* l.warte(10);
            l.text = 'Ihre Mutter Ylva verlässt die Höhle fast nie. Sie wärmt die fünf Welpen und säugt sie.';
            l.kamera = { fest: { x: -13.4, y: 0.75, z: -3.2 }, ziel: { x: -12.8, y: 0.15, z: -5.1 } };
            yield* l.warte(10);
            l.text = 'Vater Arik und die ältere Schwester Tara bringen Futter für die Mutter. Die ganze Familie hilft mit.';
            l.kamera = { fest: { x: -5.4, y: 2, z: 3.4 }, ziel: { x: -8.2, y: 0.5, z: -4 } };
            const [vater, tara] = [alle.Arik, alle.Tara];
            setze(vater, { x: 1, z: -1.5 }, -1.6);
            setze(tara, { x: 2.5, z: 1 }, -1.8);
            l.schicke(vater, { x: -5.9, z: -4.6 }, SCHRITT);
            l.schicke(tara, { x: -4, z: -1.6 }, SCHRITT);
            yield* l.warte(8);
            vater.h = { tief: 0.75, maul: 0.3 };
            tara.h = { sitzen: 1, ohren: 1, blick: -0.3 };
            yield* l.warte(3.5);
        },
    },
    {
        name: 'Erste Schritte', alter: 26, text: 'knapp 4 Wochen alt', tageszeit: 'tag', buehne: () => buehne(26),
        *ablauf(l, runa, alle) {
            const wurf = [runa, alle.Finn, alle.Lumi, alle.Ole, alle.Bosse];
            wurf.forEach((k, i) => setze(k, { x: -9.2 - i * 0.55, z: BAU.gang }, Math.PI / 2));
            setze(alle.Ylva, { x: -3, z: -2.4 }, -2.2);
            alle.Ylva.h = { liegen: 1, blick: -0.1, ohren: 0.5 };
            setze(alle.Arik, { x: -0.5, z: -4 }, -1.7);
            alle.Arik.h = { sitzen: 1, ohren: 1 };
            setze(alle.Tara, { x: -5, z: 2.5 }, 2.6);
            alle.Tara.h = { liegen: 1 };
            l.kamera = { fest: { x: -3.9, y: 0.8, z: -2.7 }, ziel: { x: -7.6, y: 0.3, z: -5.3 } };
            l.text = 'Seit gut einer Woche sind Runas Augen offen. Heute kommt sie zum ersten Mal aus der Höhle.';
            yield* l.warte(1.5);
            l.schicke(runa, { x: -5.4, z: -4.5 }, 0.9, { ohren: 0.5 });
            yield* l.warte(4.5);
            wurf.slice(1).forEach((k, i) => l.schicke(k, { x: -5.9 + i * 0.75, z: -3.9 + i % 2 * 0.7 }, 0.8 - i * 0.05));
            yield* l.warte(4);
            l.text = 'Alles ist neu: Licht, Gras, Gerüche. Die Welpen bleiben nahe am Eingang. Bei Gefahr sind sie schnell wieder drin.';
            l.kamera = { auf: runa, abstand: 2.4 };
            l.schicke(runa, { x: -4, z: -3.2 }, 0.8, { tief: 0.7 });
            yield* l.warte(5);
            runa.h = { tief: 0.8, wedeln: 0.6 };
            yield* l.warte(2);
            l.schicke(runa, { x: -3.6, z: -2.75 }, 0.8, { wedeln: 1 });
            yield* l.warte(3);
            l.text = 'Noch trinkt Runa Milch. Bald würgen die Großen auch Fleisch für sie hervor. Darum stupst sie allen an die Schnauze.';
            runa.wende = auf(runa.p, alle.Ylva.p);
            runa.h = { wedeln: 1, kopf: 1, ohren: -0.5 };
            alle.Ylva.h = { liegen: 1, blick: -0.35, tief: 0.2 };
            wurf.slice(1).forEach((k, i) => l.schicke(k, punkt(alle.Ylva.p, 0.9, -1.9 + i * 0.5), 0.8, { wedeln: 1 }));
            yield* l.warte(10);
        },
    },
    {
        name: 'Sommerplatz', alter: 85, text: '12 Wochen alt', tageszeit: 'daemmerung', buehne: () => buehne(85),
        *ablauf(l, runa, alle) {
            const s = SOMMERPLATZ;
            setze(runa, { x: s.x - 1.5, z: s.z + 1 }, 1.5);
            setze(alle.Finn, { x: s.x + 1, z: s.z + 1.2 }, -1.5);
            [alle.Lumi, alle.Ole, alle.Bosse].forEach((k, i) => { setze(k, { x: s.x - 2.5 + i * 2.2, z: s.z - 2.2 }, i); k.h = i === 1 ? { liegen: 1, schlafen: 1 } : { liegen: 1, ohren: 0.6 }; });
            setze(alle.Tara, { x: s.x + 3.6, z: s.z }, -1.6);
            alle.Tara.h = { liegen: 1, ohren: 0.5 };
            setze(alle.Ylva, { x: 3, z: -6 }, 1.6);
            setze(alle.Arik, { x: 0.5, z: -6.4 }, 1.6);
            l.kamera = { mitte: [runa, alle.Finn], abstand: 6 };
            l.text = 'Im Sommer ziehen die Welpen aus der Höhle auf einen Platz im Freien um. Hier toben sie jeden Tag.';
            yield* zeitlich(l.spielszene(runa, alle.Finn, { x: s.x, z: s.z + 0.8, r: 4 }, 5), 15);
            for (const k of [runa, alle.Finn]) k.wege = [];
            l.text = 'Beim Raufen lernt Runa, wie fest sie zubeißen darf und wann der andere genug hat. Eine feste Rangordnung gibt es unter den Welpen nicht.';
            yield* l.warte(1);
            l.kamera = { mitte: [runa, alle.Ylva], abstand: 7.5 };
            for (const [k, x] of [[alle.Ylva, 0], [alle.Arik, -1.6]]) l.schicke(k, { x: s.x - 3 + x, z: s.z + 1 }, TRAB);
            yield* l.warte(4.5);
            l.text = 'Die Eltern kommen von der Jagd zurück. Alle rennen ihnen entgegen, denn sie bringen Futter im Magen mit.';
            [runa, alle.Finn, alle.Lumi, alle.Bosse].forEach((k, i) => { l.schicke(k, punkt({ x: s.x - 3, z: s.z + 1 }, 1.05, 0.7 + i * 0.7), TRAB * 1.4, { wedeln: 1, ohren: -0.4 }); });
            yield* l.warte(3);
            alle.Ylva.h = { tief: 0.7, maul: 0.5 };
            for (const k of [runa, alle.Finn, alle.Lumi, alle.Bosse]) { k.h = { wedeln: 1, kopf: 0.7, maul: 0.2, ohren: -0.5 }; k.schaut = auf(k.p, { x: s.x - 3, z: s.z + 1 }); k.wende = k.schaut; }
            yield* l.warte(6);
        },
    },
    {
        name: 'Erster Winter', alter: 260, text: '8 Monate alt', tageszeit: 'daemmerung', buehne: () => buehne(260, { geschwister: 3 }),
        *ablauf(l, runa, alle) {
            const reihe = [alle.Ylva, alle.Arik, alle.Tara, runa, alle.Finn, alle.Lumi, alle.Ole];
            const start = { x: 17, z: 3 };
            reihe.forEach((k, i) => { setze(k, { x: start.x + i * 1.7, z: start.z + 0.4 }, -Math.PI / 2); k.wege = [{ x: 8, z: 4 }, { x: 0, z: 3.4 }, { x: -9, z: 3 }, { x: -19, z: 1 }, { x: -24, z: -8 }, ...RUNDWEG.slice(3, 5).reverse()]; k.tempo = 1.6; k.vorn = reihe[i - 1] ?? null; });
            l.kamera = { fest: { x: 4, y: 1.7, z: 11.5 }, mitte: reihe.slice(0, 5) };
            l.text = 'Runa ist fast so groß wie ihre Mutter und zieht jetzt mit. Im Schnee laufen alle hintereinander, das spart Kraft.';
            yield* l.warte(11);
            l.kamera = { auf: runa, abstand: 4.5 };
            l.text = 'Oft setzen sie die Pfoten genau in die Abdrücke der anderen. An der Spur sieht man dann kaum, wie viele es waren.';
            yield* l.warte(10);
            l.text = 'Der Winter ist hart für Wild, das schon geschwächt ist. Für Wölfe ist er deshalb oft die leichtere Zeit. Von den Älteren lernt Runa das Jagen.';
            yield* l.warte(10);
        },
    },
    {
        name: 'Babysitterin', alter: 396, text: '13 Monate alt', tageszeit: 'tag', buehne: () => buehne(396, { geschwister: 1, neue: 4 }),
        *ablauf(l, runa, alle) {
            const kleine = [alle.Jola, alle.Milo, alle.Kaja, alle.Piet];
            setze(runa, { x: -3.6, z: -0.6 }, 0.6);
            runa.h = { liegen: 1, ohren: 0.4, blick: 0.3 };
            kleine.forEach((k, i) => { setze(k, punkt(runa.p, 1.3 + i * 0.25, 0.2 + i * 0.55), 3.3 + i * 0.55); k.h = i === 2 ? { bogen: 1, wedeln: 1 } : { wedeln: 1, ohren: 0.4 }; });
            setze(alle.Ylva, { x: 1.8, z: -2.6 }, 1.5);
            setze(alle.Arik, { x: 3.4, z: -1.4 }, 1.5);
            setze(alle.Finn, { x: 0.2, z: -3.6 }, 1.5);
            l.kamera = { fest: { x: -5.6, y: 1.5, z: 5.2 }, ziel: { x: -2.2, y: 0.4, z: -1.2 } };
            l.text = 'Ein Jahr später: Runa hat vier neue Geschwister. Die Eltern gehen jagen, und Runa passt auf die Kleinen auf.';
            [alle.Ylva, alle.Arik, alle.Finn].forEach((k, i) => l.schicke(k, { x: 21, z: -10 + i * 1.5 }, 1.7));
            yield* l.warte(9);
            l.text = 'Runa ist ein Jährling. Sie hat keine eigenen Welpen, hilft aber bei der Aufzucht mit. So übt sie für später.';
            l.kamera = { auf: runa, abstand: 3.6 };
            kleine.slice(0, 2).forEach((k, i) => l.schicke(k, punkt(runa.p, 0.62, 1.7 - i * 2.2), 1, { wedeln: 1 }));
            yield* l.warte(4);
            runa.h = { liegen: 1, blick: 0.6, tief: 0.35, ohren: -0.1 };
            yield* l.warte(6);
            runa.h = {};
            yield* l.warte(1.2);
            runa.h = { bogen: 1, wedeln: 1, schwanz: 0.7, maul: 0.3 };
            l.text = 'Und natürlich spielt sie mit ihnen. Wölfe tun das ihr Leben lang.';
            kleine.forEach((k, i) => l.schicke(k, punkt(runa.p, 1.8 + i % 2 * 0.5, -0.2 + i * 0.5), 1.6, { wedeln: 1 }));
            yield* l.warte(3);
            kleine.forEach((k, i) => { k.h = i % 2 ? { bogen: 1, wedeln: 1 } : { wedeln: 1, maul: 0.3 }; k.wende = auf(k.p, runa.p); });
            yield* l.warte(6);
        },
    },
    {
        name: 'Abwandern', alter: 580, text: '19 Monate alt', tageszeit: 'daemmerung', buehne: () => buehne(580, { geschwister: 1 }),
        *ablauf(l, runa, alle) {
            setze(alle.Ylva, { x: -4, z: 0.5 }, 1.5);
            setze(alle.Arik, { x: -5.5, z: 2.5 }, 1.5);
            setze(alle.Finn, { x: -6, z: -1 }, 1.4);
            alle.Ylva.h = { sitzen: 1, ohren: 1 };
            alle.Arik.h = { liegen: 1, ohren: 1 };
            setze(runa, { x: -1, z: 2 }, 1.6);
            l.schicke(runa, { x: 7, z: 5 }, SCHRITT);
            l.kamera = { fest: { x: 11.5, y: 1.4, z: 9 }, ziel: { x: 0, y: 0.6, z: 1.5 } };
            l.text = 'Runa ist erwachsen. In diesem Winter verlässt sie ihre Familie. Niemand vertreibt sie, sie sucht einen Partner und ein eigenes Revier.';
            yield* l.warte(7);
            runa.wende = -1.9;
            runa.h = { ohren: 1 };
            yield* l.warte(4);
            l.schicke(runa, { x: 20, z: 1.5 }, TRAB);
            runa.wege.push({ x: 23, z: -14 }, { x: 10, z: -24 }, { x: -8, z: -23 }, { x: -24, z: -18 });
            l.kamera = { auf: runa, abstand: 5 };
            yield* l.warte(1);
            l.text = 'Allein zu wandern ist gefährlich. Sie muss Straßen überqueren, fremden Rudeln ausweichen und ohne Hilfe jagen.';
            yield* l.warte(9);
            l.text = 'Manche Wölfe legen dabei viele Hundert Kilometer zurück. Von einem jungen Wolf aus der Lausitz weiß man, dass er bis nach Belarus gelaufen ist.';
            yield* l.warte(10);
        },
    },
    {
        name: 'Partnersuche', alter: 640, text: '21 Monate alt', tageszeit: 'nacht', buehne: () => buehne(640, { eltern: false, geschwister: 0, falk: true }),
        *ablauf(l, runa, alle) {
            const falk = alle.Falk;
            setze(runa, { x: -2, z: 3 }, 0.9);
            setze(falk, { x: 19, z: 1 }, -1.6);
            l.kamera = { auf: runa, abstand: 4.5 };
            l.text = 'Nach vielen Nächten findet Runa ein Gebiet, in dem kein anderes Rudel lebt. Sie heult und horcht.';
            yield* l.warte(2);
            runa.h = { heulen: 1 };
            l.heult = true;
            yield* l.warte(6);
            runa.h = { ohren: 1, kopf: 0.4 };
            l.heult = false;
            yield* l.warte(2.5);
            l.text = 'Jemand antwortet. Es ist Falk, ein Rüde aus einem anderen Rudel. Auch er ist allein.';
            l.schicke(falk, { x: 3, z: 3.6 }, TRAB, { ohren: 0.6 });
            l.kamera = { mitte: [runa, falk], abstand: 6.5 };
            yield* l.bis(() => !falk.wege.length, 9);
            runa.wende = auf(runa.p, falk.p);
            yield* l.warte(1.5);
            l.text = 'Vorsichtig beschnuppern sie sich. Dann eine Verbeugung: Willst du spielen?';
            yield* zeitlich(l.spielszene(runa, falk, { ...LICHTUNG, z: 3, r: 5.5 }, 5), 14);
            for (const k of [runa, falk]) k.wege = [];
        },
    },
    {
        name: 'Eigenes Rudel', alter: 757, text: '2 Jahre alt', tageszeit: 'daemmerung', buehne: () => buehne(757, { eltern: false, geschwister: 0, falk: true, eigene: 5 }),
        *ablauf(l, runa, alle) {
            const kleine = [alle.Alma, alle.Levi, alle.Svea, alle.Nilo, alle.Mira];
            kleine.forEach((k, i) => setze(k, { x: -9.1 - i * 0.55, z: BAU.gang }, Math.PI / 2));
            setze(runa, { x: -4.4, z: -2.6 }, -2.4);
            setze(alle.Falk, { x: -1.5, z: -3.4 }, -1.8);
            alle.Falk.h = { sitzen: 1, ohren: 0.8 };
            l.kamera = { fest: { x: -0.9, y: 1.5, z: 2.6 }, ziel: { x: -5.6, y: 0.4, z: -4 } };
            l.text = 'Im Mai liegen fünf Welpen in Runas eigener Höhle. Heute kommen sie zum ersten Mal heraus.';
            yield* l.warte(3);
            kleine.forEach((k, i) => l.schicke(k, { x: -6 + i % 3 * 0.85, z: -4 + (i > 2 ? 0.9 : 0) }, 0.95 - i * 0.07, { ohren: 0.4 }));
            yield* l.warte(9);
            l.text = 'Aus zwei Wölfen ist eine Familie geworden. Runa und Falk sind nun die Eltern. Sie führen das Rudel, weil sie Mutter und Vater sind.';
            l.schicke(kleine[0], punkt(runa.p, 0.75, -2.4), 0.8, { wedeln: 1, kopf: 0.8 });
            kleine.slice(1).forEach((k, i) => { k.h = i % 2 ? { sitzen: 1 } : { wedeln: 1 }; });
            yield* l.warte(2);
            runa.h = { tief: 0.75, ohren: 0.2, wedeln: 0.5 };
            l.kamera = { fest: { x: -2.4, y: 0.9, z: 0.1 }, ziel: { x: -4.9, y: 0.4, z: -3.2 } };
            yield* l.warte(9);
            l.text = 'In ein, zwei Jahren werden auch diese Welpen losziehen. Dann beginnt die Geschichte von vorn.';
            runa.h = { ohren: 0.5, blick: 0.3 };
            l.kamera = { fest: { x: 5, y: 3.4, z: 8 }, ziel: { x: -4.5, y: 0.6, z: -3.2 } };
            yield* l.warte(9);
        },
    },
];

function* zeitlich(szene, s) { let dt = 0; while (s > 0 && !szene.next(dt).done) s -= dt = yield; }

/** Baut die Bühne eines Kapitels. `fertig` wird wahr, sobald der Ablauf zu Ende ist. */
export function starteKapitel(n)
{
    const kapitel = KAPITEL[n], leben = new Rudelleben(kapitel.buehne(), kapitel.tageszeit);
    const alle = Object.fromEntries(leben.woelfe.map(k => [k.wolf.name, k]));
    leben.starteRegie('leben', function* () { yield* kapitel.ablauf(leben, alle.Runa, alle); leben.fertig = true; while (true) yield; }(), leben.woelfe);
    // In der Höhle liegen Mutter und Welpen schon richtig, die Regie überlässt sie ihrem Alltag
    if (n === 0) for (const k of leben.woelfe) if (k.p.z < BAU.schnitt) k.regie = false;
    leben.runa = alle.Runa;
    return leben;
}
