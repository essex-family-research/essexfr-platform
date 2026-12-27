// Curated term popovers for the 10 published research notes — the exact
// list Muse Spark approved (brief §3), keyed by article slug. No terms were
// added beyond that list; entries whose wording never occurs in the article
// BODY are omitted here and logged in the workspace evidence table instead:
//   * essex-manorial-records-copyhold — PLACE "Colchester" (only in image
//     captions/alt, never body prose);
//   * essex-electoral-registers-poll-books — PLACE "Colchester" (ditto);
//   * essex-merchant-seamen-royal-navy — TERM "Registers of Seamen" (only in
//     the section heading, never body prose).
// Explanations are 1–2 plain-English sentences taken from the article's own
// content and recorded sources (meaning unchanged). Every "Read more →"
// target is the article's own reference: the matching TNA research guide,
// or the Gazette about page for article 10. `thumbIndex` picks one of the
// article's two photographs only where the subject clearly fits; the credit
// line is derived from the photograph's own caption at render time.

import type { ArticleTerm } from "../research/markdown";

const TNA_WILLS =
  "https://www.nationalarchives.gov.uk/help-with-your-research/research-guides/wills-or-administrations-before-1858/";
const TNA_MANORS = "https://www.nationalarchives.gov.uk/help-with-your-research/research-guides/manors/";
const TNA_POVERTY =
  "https://www.nationalarchives.gov.uk/help-with-your-research/research-guides/poverty-poor-laws/";
const TNA_ELECTORAL =
  "https://www.nationalarchives.gov.uk/help-with-your-research/research-guides/electoral-registration/";
const TNA_RAILWAY =
  "https://www.nationalarchives.gov.uk/help-with-your-research/research-guides/railway-workers/";
const TNA_SEAMEN =
  "https://www.nationalarchives.gov.uk/help-with-your-research/research-guides/merchant-seamen-in-service-before-1914/";
const TNA_OATHS =
  "https://www.nationalarchives.gov.uk/help-with-your-research/research-guides/oaths-loyalty-crown-church-of-england/";
const TNA_TRANSPORT =
  "https://www.nationalarchives.gov.uk/help-with-your-research/research-guides/criminal-transportation/";
const TNA_VALUATION =
  "https://www.nationalarchives.gov.uk/help-with-your-research/research-guides/valuation-office-survey-land-value-ownership-1910-1915/";
const GAZETTE_ABOUT = "https://www.thegazette.co.uk/about";

export const ARTICLE_TERMS: Readonly<Record<string, readonly ArticleTerm[]>> = {
  "essex-wills-probate-before-1858": [
    {
      id: "probate",
      variants: ["probate"],
      kicker: "TERM",
      title: "probate",
      explanation:
        "The legal proving of a dead person's will. Before 1858 it belonged to the church courts — more than 200 of them — with no central index tying them together.",
      sourceUrl: TNA_WILLS,
      thumbIndex: 1,
    },
    {
      id: "pcc",
      variants: ["Prerogative Court of Canterbury (PCC)"],
      kicker: "TERM",
      title: "Prerogative Court of Canterbury (PCC)",
      explanation:
        "The top of the pre-1858 court ladder: it proved wills where personal estate worth more than £5 lay in more than one diocese of the Canterbury province — by the late 1850s about 40% of all wills.",
      sourceUrl: TNA_WILLS,
    },
    {
      id: "letters-of-administration",
      variants: ["letters of administration"],
      kicker: "TERM",
      title: "letters of administration",
      explanation:
        "When there was no valid will, the court issued this grant to divide the estate under court rules; they are in PROB 6 with indexes in PROB 12.",
      sourceUrl: TNA_WILLS,
    },
    {
      id: "inventories",
      variants: ["inventories"],
      kicker: "TERM",
      title: "inventories",
      explanation:
        "Room-by-room lists of a household's contents, plus stock, crops and debts, required with wills until 1782 — more than 60,000 survive in the PROB series.",
      sourceUrl: TNA_WILLS,
    },
    {
      id: "chelmsford",
      variants: ["Chelmsford"],
      kicker: "PLACE",
      title: "Chelmsford",
      explanation:
        "The county town of Essex, where the Essex Record Office holds the county's church-court will records — and not every Essex will is here: the diocese sat in London.",
      sourceUrl: TNA_WILLS,
      thumbIndex: 0,
    },
    {
      id: "archdeaconry",
      variants: ["archdeaconry"],
      kicker: "TERM",
      title: "archdeaconry",
      explanation:
        "One of a diocese's administrative areas. Property confined to a single archdeaconry was proved in that archdeaconry's court — geography helped decide which court took the will.",
      sourceUrl: TNA_WILLS,
    },
  ],

  "essex-manorial-records-copyhold": [
    {
      id: "copyhold",
      variants: ["copyhold", "copyholders"],
      kicker: "TERM",
      title: "copyhold",
      explanation:
        "Land held by the custom of the manor: the tenant's proof of title was a written copy of the entry made in the manor court's roll — which is where the word comes from.",
      sourceUrl: TNA_MANORS,
    },
    {
      id: "court-baron",
      variants: ["court baron"],
      kicker: "TERM",
      title: "court baron",
      explanation:
        "The manor court that dealt with the landholding business of free and customary tenants — transfers, disputes and the admission of heirs.",
      sourceUrl: TNA_MANORS,
    },
    {
      id: "court-leet",
      variants: ["court leet"],
      kicker: "TERM",
      title: "court leet",
      explanation:
        "The manor court that dealt with minor offences, sharing the manor's work with the court baron's land business.",
      sourceUrl: TNA_MANORS,
    },
    {
      id: "court-rolls",
      variants: ["court rolls"],
      kicker: "TERM",
      title: "court rolls",
      explanation:
        "The manor's record of its own business — land transfers, disputes, bye-laws and admissions of heirs; likely in Latin until 1733, and able to follow families absent from parish registers.",
      sourceUrl: TNA_MANORS,
    },
    {
      id: "manorial-documents-register",
      variants: ["Manorial Documents Register"],
      kicker: "TERM",
      title: "Manorial Documents Register",
      explanation:
        "A national catalogue of surviving manorial records, searchable by parish, manor and document type. Its reference is a catalogue pointer — the “Held by” field tells you where the papers actually are.",
      sourceUrl: TNA_MANORS,
    },
  ],

  "essex-settlement-papers-bastardy": [
    {
      id: "settlement",
      variants: ["settlement"],
      kicker: "TERM",
      title: "settlement",
      explanation:
        "The parish legally responsible for supporting a person — generally the parish of birth, or a husband's parish for a married woman. Settlement examinations name birthplace, service, marriage and children.",
      sourceUrl: TNA_POVERTY,
      thumbIndex: 0,
    },
    {
      id: "bastardy",
      variants: ["bastardy bonds", "bastardy"],
      kicker: "TERM",
      title: "bastardy bonds",
      explanation:
        "The process that made the father of an illegitimate child pay for its maintenance so the cost would not fall on the ratepayers — typically an examination followed by a bond.",
      sourceUrl: TNA_POVERTY,
    },
    {
      id: "overseers",
      variants: ["overseers"],
      kicker: "TERM",
      title: "overseers",
      explanation:
        "The parish officers who administered poor relief; their accounts record who received relief and how much.",
      sourceUrl: TNA_POVERTY,
    },
    {
      id: "poor-law-unions",
      variants: ["poor law unions", "board of guardians", "boards of guardians"],
      kicker: "TERM",
      title: "poor law unions / boards of guardians",
      explanation:
        "After the 1834 reform, parishes were grouped into poor law unions, each run by a board of guardians with its own workhouse; central records for these years are the MH series at The National Archives.",
      sourceUrl: TNA_POVERTY,
    },
    {
      id: "saffron-walden",
      variants: ["Saffron Walden"],
      kicker: "PLACE",
      title: "Saffron Walden",
      explanation:
        "A north Essex town whose parish chest preserved more than 140 bastardy bonds from 1669–1834, deposited with the Essex Record Office.",
      sourceUrl: TNA_POVERTY,
      thumbIndex: 0,
    },
    {
      id: "quarter-sessions-settlement",
      variants: ["Quarter Sessions"],
      kicker: "TERM",
      title: "Quarter Sessions",
      explanation:
        "When two parishes disagreed over who was responsible for a person's poor relief, the dispute moved up to the county Quarter Sessions — its papers are among the surviving records.",
      sourceUrl: TNA_POVERTY,
    },
  ],

  "essex-electoral-registers-poll-books": [
    {
      id: "electoral-registers",
      variants: ["electoral registers"],
      kicker: "TERM",
      title: "electoral registers",
      explanation:
        "Annual lists of voters produced every year since 1832, giving name, address and the qualification registered — a bridge between the decennial censuses.",
      sourceUrl: TNA_ELECTORAL,
      thumbIndex: 0,
    },
    {
      id: "poll-books",
      variants: ["poll books"],
      kicker: "TERM",
      title: "poll books",
      explanation:
        "Pre-1832 lists that printed, name by name, who voted for whom in county elections, with the qualification that entitled each man to vote.",
      sourceUrl: TNA_ELECTORAL,
      thumbIndex: 0,
    },
    {
      id: "freeholders",
      variants: ["freeholders"],
      kicker: "TERM",
      title: "freeholders",
      explanation:
        "Owners of freehold land — in county elections before 1832, freehold property was typically what entitled them to vote.",
      sourceUrl: TNA_ELECTORAL,
    },
    {
      id: "qualifying-property",
      variants: ["qualifying property"],
      kicker: "TERM",
      title: "qualifying property",
      explanation:
        "The property that entitled a person to vote — not always his home address, so he may appear in a register for a shop, farm or building in a parish where he did not live.",
      sourceUrl: TNA_ELECTORAL,
    },
  ],

  "essex-railway-workers-great-eastern": [
    {
      id: "great-eastern-railway",
      variants: ["Great Eastern Railway"],
      kicker: "TERM",
      title: "Great Eastern Railway",
      explanation:
        "Created by Act of 7 August 1862, its main line ran from London Liverpool Street to Norwich via Chelmsford, Colchester and Southend — about 1,200 miles — before grouping into the LNER in 1923.",
      sourceUrl: TNA_RAILWAY,
      thumbIndex: 0,
    },
    {
      id: "liverpool-street",
      variants: ["Liverpool Street"],
      kicker: "PLACE",
      title: "Liverpool Street",
      explanation:
        "The London terminus of the Great Eastern Railway's main line — the gateway between Essex towns and the capital's networks.",
      sourceUrl: TNA_RAILWAY,
      thumbIndex: 0,
    },
    {
      id: "harwich-railway",
      variants: ["Harwich"],
      kicker: "PLACE",
      title: "Harwich",
      explanation:
        "An Essex town on the GER network: Harwich Town railway station opened in 1866, tying the port to the company's lines.",
      sourceUrl: TNA_RAILWAY,
      thumbIndex: 1,
    },
    {
      id: "lner",
      variants: ["LNER"],
      kicker: "TERM",
      title: "LNER",
      explanation:
        "The London and North Eastern Railway, formed by the 1923 grouping. Great Eastern staff are reached through its inherited series, such as RAIL 397 — follow the decade, not the livery.",
      sourceUrl: TNA_RAILWAY,
    },
    {
      id: "staff-registers",
      variants: ["staff registers"],
      kicker: "TERM",
      title: "staff registers",
      explanation:
        "Company registers typically giving name, occupation, place of work, pay, fines, and absence or ill health. Search by company, department and place — there is no central name index.",
      sourceUrl: TNA_RAILWAY,
    },
  ],

  "essex-merchant-seamen-royal-navy": [
    {
      id: "crew-lists",
      variants: ["crew lists"],
      kicker: "TERM",
      title: "crew lists",
      explanation:
        "Agreements and crew lists naming a ship's crew — the main surviving evidence for the 1858–1913 gap when no central seamen's registers existed. You generally need the ship's name first.",
      sourceUrl: TNA_SEAMEN,
    },
    {
      id: "port-of-registry",
      variants: ["port of registry"],
      kicker: "TERM",
      title: "port of registry",
      explanation:
        "The port a ship was registered at. Start from the Essex ports — Harwich, Maldon, Wivenhoe, Brightlingsea — then the ship, then the crew list, then the man.",
      sourceUrl: TNA_SEAMEN,
    },
    {
      id: "harwich-seafarers",
      variants: ["Harwich"],
      kicker: "PLACE",
      title: "Harwich",
      explanation:
        "One of Essex's historic home ports for North Sea and coastal voyages — a starting point for a coastal ancestor's paper trail.",
      sourceUrl: TNA_SEAMEN,
      thumbIndex: 0,
    },
    {
      id: "maldon",
      variants: ["Maldon"],
      kicker: "PLACE",
      title: "Maldon",
      explanation:
        "A Blackwater estuary river port, one of the county's home ports for coastal trade.",
      sourceUrl: TNA_SEAMEN,
      thumbIndex: 1,
    },
    {
      id: "clip",
      variants: ["CLIP"],
      kicker: "TERM",
      title: "CLIP",
      explanation:
        "The Crew List Indexing database lets you trace a ship by name, port or official number — the practical route from a man's name to his crew list.",
      sourceUrl: TNA_SEAMEN,
    },
  ],

  "essex-oaths-protestation-returns": [
    {
      id: "protestation",
      variants: ["Protestation"],
      kicker: "TERM",
      title: "Protestation",
      explanation:
        "The 1641 oath, ordered by the House of Commons, that every adult man swear allegiance to the Protestant religion. The signed parish lists survive for about a third of English counties — seventeen in Essex parish registers.",
      sourceUrl: TNA_OATHS,
      thumbIndex: 0,
    },
    {
      id: "solemn-association",
      variants: ["Association Oath Rolls", "Solemn Association"],
      kicker: "TERM",
      title: "Solemn Association",
      explanation:
        "The 1696 loyalty oath to William III required after an attempt on his life — compulsory for office holders, and the lists also catch clergy, gentry and livery freemen. Refusers are often listed by name.",
      sourceUrl: TNA_OATHS,
    },
    {
      id: "boxted",
      variants: ["Boxted"],
      kicker: "PLACE",
      title: "Boxted",
      explanation:
        "A north Essex village whose St Peter's parish register preserves the 1641 Protestation return — 131 men aged over 18, some signing their names, others making their mark.",
      sourceUrl: TNA_OATHS,
      thumbIndex: 0,
    },
    {
      id: "parish-registers",
      variants: ["parish registers"],
      kicker: "TERM",
      title: "parish registers",
      explanation:
        "The Church of England's registers of baptisms, marriages and burials — here also the place where seventeen Essex Protestation returns were preserved.",
      sourceUrl: TNA_OATHS,
      thumbIndex: 1,
    },
  ],

  "essex-convicts-transportation": [
    {
      id: "transportation",
      variants: ["transportation"],
      kicker: "TERM",
      title: "transportation",
      explanation:
        "The sentence of exile beyond the seas: America and the West Indies before 1776, Australia after 1787. As a sentence it effectively stopped in 1857; the system ended in 1868.",
      sourceUrl: TNA_TRANSPORT,
    },
    {
      id: "quarter-sessions-convicts",
      variants: ["Quarter Sessions"],
      kicker: "TERM",
      title: "Quarter Sessions",
      explanation:
        "The county court where an Essex defendant could be tried before sentence — the first link in the route: trial at Quarter Sessions or assizes, then sentence, then hulk or ship.",
      sourceUrl: TNA_TRANSPORT,
    },
    {
      id: "assizes",
      variants: ["assizes"],
      kicker: "TERM",
      title: "assizes",
      explanation:
        "The higher criminal court, alongside Quarter Sessions, where serious offences were tried; a conviction there opens the same sentence-to-transportation paper trail.",
      sourceUrl: TNA_TRANSPORT,
    },
    {
      id: "hulk",
      variants: ["hulk"],
      kicker: "TERM",
      title: "hulk",
      explanation:
        "The moored prison ships convicts waited in before transportation — HO 8 quarterly returns list prisoners on hulks, and a man condemned in Essex could wait, or never board a ship at all.",
      sourceUrl: TNA_TRANSPORT,
    },
  ],

  "essex-valuation-office-survey-1910": [
    {
      id: "valuation-office-survey",
      variants: ["Valuation Office Survey"],
      kicker: "TERM",
      title: "Valuation Office Survey",
      explanation:
        "The 1910–1915 survey that valued every plot in England and Wales for the Finance (1909–1910) Act — often called Lloyd George's Domesday — recording owner, occupier, rent, area and value.",
      sourceUrl: TNA_VALUATION,
      thumbIndex: 0,
    },
    {
      id: "field-books",
      variants: ["field books"],
      kicker: "TERM",
      title: "field books",
      explanation:
        "The survey's working notebooks (series IR 58), covering about 100 plots each, reached via hereditament numbers on the annotated Ordnance Survey plans — arranged by income tax parish, not by street.",
      sourceUrl: TNA_VALUATION,
      thumbIndex: 0,
    },
    {
      id: "chelmsford-valuation",
      variants: ["Chelmsford"],
      kicker: "PLACE",
      title: "Chelmsford",
      explanation:
        "One of the two Essex areas — with Basildon — whose 1910 Valuation Office records were destroyed when the offices were bombed in the Second World War.",
      sourceUrl: TNA_VALUATION,
      thumbIndex: 1,
    },
    {
      id: "basildon",
      variants: ["Basildon"],
      kicker: "PLACE",
      title: "Basildon",
      explanation:
        "The other Essex area whose Valuation Office records did not survive the war — if your parish falls there, the field books and working plans simply are not there.",
      sourceUrl: TNA_VALUATION,
    },
    {
      id: "tithe",
      variants: ["tithe"],
      kicker: "TERM",
      title: "tithe",
      explanation:
        "The separate 1836 tithe commutation system: tithe maps and apportionments record a church tax on land. Useful alongside the 1910 survey — but a hereditament number is not a tithe plot number.",
      sourceUrl: TNA_VALUATION,
    },
  ],

  "london-gazette-essex-family-history": [
    {
      id: "london-gazette",
      variants: ["The London Gazette"],
      kicker: "TERM",
      title: "The London Gazette",
      explanation:
        "The official public record, published since 1665 (as the Oxford Gazette until 1666), carrying more than 450 types of notice — free, fully searchable and placed by verified persons.",
      sourceUrl: GAZETTE_ABOUT,
    },
    {
      id: "deceased-estates",
      variants: ["deceased estates"],
      kicker: "TERM",
      title: "deceased estates",
      explanation:
        "Notices naming the deceased, an address and the date of death — among the insolvency and deceased-estate notices that make up the majority of what the Gazette carries.",
      sourceUrl: GAZETTE_ABOUT,
    },
    {
      id: "bankruptcies",
      variants: ["bankruptcies"],
      kicker: "TERM",
      title: "bankruptcies",
      explanation:
        "Insolvency notices: a commission of bankruptcy itself was published, often naming a business, an address and a date — a precise anchor between census years.",
      sourceUrl: GAZETTE_ABOUT,
      thumbIndex: 1,
    },
  ],
};

/** Terms for a slug; unknown slug → empty list (pages fall back safely). */
export function termsForSlug(slug: string): readonly ArticleTerm[] {
  return ARTICLE_TERMS[slug] ?? [];
}
