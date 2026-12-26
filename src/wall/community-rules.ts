// Community Rules — Michael's verbatim text (workspace `Community_Rules.txt`),
// rendered in the sign-up Step 3 modal (OpenSpec signup-three-steps SIGNUP-R3)
// and shown in-flow when JavaScript is unavailable.
//
// The text below is a byte-for-byte copy of the supplied file. Do not edit,
// summarise or reword it here: `community-rules.test.ts` pins the normalised
// SHA-256 and the structure (title, updated line, intro, 11 sections, list
// sizes). Paragraph / section / list structure is preserved by the parser:
// `- ` lines become <ul> items and `N ` lines become <ol> items; list markers
// are rendered as literal text (list-style none) so the dialog's visible text
// matches the source file word for word after whitespace normalisation.

import { escapeHtml } from "../design/components";

export const COMMUNITY_RULES_TITLE = "Community Rules";
export const COMMUNITY_RULES_UPDATED = "Last updated: Dec 26, 2026";

/** Normalised SHA-256 (whitespace collapsed) of COMMUNITY_RULES_TEXT. */
export const COMMUNITY_RULES_NORMALISED_SHA256 = "8a5767a2d9f80c19ac779f07d22d2397f2e43f6b229036d1905b357f38b1ef3f";

export const COMMUNITY_RULES_TEXT = `Community Rules
Last updated: Dec 26, 2026
Essex Family Research is a free research platform operated by DANDENONG, LLLP. These rules apply to everything members post, upload or share, including research articles, blog posts, group discussions, comments, images and files, whether public, shared with selected members, or private.
1. Post your own research
Post your own research: your writing, your analysis, your transcriptions, and your own photographs of places, memorials, documents and family items in your possession.
Facts may be stated in your own words. Names, dates, places and relationships are not owned by anyone, but the way another person or service presents them may be protected.
You are responsible for everything you post, including its accuracy and the sources you cite.
2. Credit is required, but credit is not permission
Naming the author, archive or website a file came from does not give you the right to post it.
You may post material belonging to someone else only if:
    - it is in the public domain, and you name the archive or source it came from;
    - it is under a licence that allows reuse, such as Creative Commons, and you follow that licence; or
    - you have permission from the rights holder, and you state that it is posted with permission.
In every case, credit the source. A good citation names the archive or publication, the collection, and the reference number, page or entry, so that another researcher can find the original.
3. What must not be posted
    - Record images, screenshots, transcriptions or data copied from subscription services, books, archives or other websites, including Ancestry, Findmypast, MyHeritage and FamilySearch
    - Scans of whole pages, chapters, articles or maps from works still in copyright
    - Bulk data copied from another database
    - Images carrying another archive's or service's watermark
    - Another member's research, photographs or files, reposted without their permission
Instead, link to the original record, state the facts in your own words with a citation, or show a short excerpt or small cropped detail where it is genuinely needed for discussion, for example to ask for help reading handwriting.
Posting privately, or inside a group, does not make infringing material permitted.
4. Declare the source of every file
When you attach an image or file, you must state where it came from: your own work, a public domain source, material you have permission to post, or a short excerpt for discussion. Files without a declared source may be hidden until the source is provided.
5. Respect living people
Do not post personal data about living people without their consent, including addresses, telephone numbers, email addresses, identification numbers, medical information, or photographs of children.
Be especially careful with adoption, parentage and DNA information. Do not publish DNA results, matches or conclusions that identify or could identify a living person who has not agreed to be identified.
If a living person asks for information about themselves to be removed, we will normally remove it.
6. Keep it suitable for researchers of all ages
Do not post pornographic or sexually explicit material.
Historical material, including classical artwork, memorial sculpture, and medical or archival records, may be permitted where it is genuinely relevant to research. We decide such cases at our discretion, and we may restrict or remove material that is not clearly relevant.
7. No selling or advertising
Do not post advertising, offers to sell goods or services, affiliate links, fundraising appeals, or repeated promotional messages. This includes promoting your own books, publications, research services, courses, websites or social media channels.
You may cite a published work, including your own, where it is genuinely relevant as a source for the research you are discussing, with a normal bibliographic citation. A citation is not an advertisement: do not add prices, purchase links, discount codes or calls to buy.
If you are unsure whether something counts as promotion, ask us before posting it.
8. Be accurate and be civil
    - Cite sources that you have actually seen, and that another researcher could find from your citation
    - Distinguish what a source says from what you conclude from it, and mark speculation as speculation
    - Correct your own errors when you find them, and note the correction
    - Disagree with research, not with people. No harassment, abuse, threats or discrimination
    - Do not impersonate another person or misrepresent your qualifications or sources
    - Do not present reconstructed, restored or colourised material as an original historical record; label it as such, and link to the original where possible
    - Do not post spam, malware, or links intended to mislead
9. Your content and Archive Materials
You keep ownership of the research you post. By posting, you give us permission to display, store and share it on the platform according to the visibility you chose: public, selected members, or private.
Archive Materials made available to members, including wills and maps, are for your personal research and private study only. Do not copy, redistribute, publish or sell them, or make them available to non-members, whether or not you charge for them. Maps shown to non-members are watermarked previews and must not be reproduced.
10. Reporting and takedown
If you believe material on the platform infringes your rights, or concerns you as a living person, contact us at copyright@essexfr.org with your name, the material concerned, its URL, and why you believe it should be removed. We will review reports promptly and remove or disable access where appropriate.
11. Enforcement
We may remove content, hide attachments, restrict features, or suspend or terminate an account that breaches these rules or the Terms of Service, with or without prior notice.
Where a breach appears to be inadvertent, which is common with copyright, we will normally:
    1 hide the file concerned and leave the article in place, explain the issue, and invite the member to replace it with a link, a short excerpt, or the facts in their own words;
    2 on a second occasion, remove the post and issue a formal warning;
    3 on further occasions, restrict posting, and ultimately terminate the account.
Accounts of members who repeatedly post infringing material will be terminated.
If you believe we made a mistake, reply to the notice we sent you and explain why. We will review it.
`;

export type CommunityRulesBlock =
  | { kind: "p"; text: string }
  | { kind: "ul"; items: string[] }
  | { kind: "ol"; items: string[] };

export interface CommunityRulesSection {
  /** Section number 1..11 as written in the source. */
  number: number;
  /** Heading without the leading number, e.g. "Post your own research". */
  heading: string;
  /** Heading exactly as written in the source, e.g. "1. Post your own research". */
  headingText: string;
  blocks: CommunityRulesBlock[];
}

export interface CommunityRulesDoc {
  title: string;
  updated: string;
  intro: string;
  sections: CommunityRulesSection[];
}

const SECTION_RE = /^(\d+)\.\s+(.+)$/;
const BULLET_RE = /^\s+-\s+(.+)$/;
const NUMBERED_RE = /^\s+(\d+)\s+(.+)$/;

/**
 * Parse the plain-text Community Rules into title, updated line, intro and
 * sections with paragraph / bullet-list / numbered-list blocks. Pure function
 * over the source text; throws on malformed input so a drifted copy fails loudly
 * at render/test time instead of silently dropping content.
 */
export function parseCommunityRules(text: string): CommunityRulesDoc {
  const lines = text.split(/\r?\n/);
  const title = (lines[0] ?? "").trim();
  const updated = (lines[1] ?? "").trim();
  if (title !== COMMUNITY_RULES_TITLE || updated !== COMMUNITY_RULES_UPDATED) {
    throw new Error("Community Rules text header is not the expected verbatim header");
  }
  const introLines: string[] = [];
  const sections: CommunityRulesSection[] = [];
  let block: CommunityRulesBlock | null = null;
  const pushBlock = (target: CommunityRulesSection, next: CommunityRulesBlock): CommunityRulesBlock => {
    target.blocks.push(next);
    return next;
  };
  for (let index = 2; index < lines.length; index += 1) {
    const line = (lines[index] ?? "").replace(/\s+$/, "");
    if (line.trim() === "") continue;
    let section: CommunityRulesSection | null = sections.length > 0 ? sections[sections.length - 1] : null;
    const sectionMatch = SECTION_RE.exec(line);
    if (sectionMatch !== null) {
      const number = Number(sectionMatch[1]);
      if (number !== sections.length + 1) {
        throw new Error(`Community Rules section ${sectionMatch[1]} is out of order`);
      }
      section = { number, heading: sectionMatch[2], headingText: line.trim(), blocks: [] };
      sections.push(section);
      block = null;
      continue;
    }
    const bullet = BULLET_RE.exec(line);
    if (bullet !== null) {
      if (section === null) throw new Error("Community Rules bullet list before the first section");
      if (block !== null && block.kind === "ul") block.items.push(bullet[1]);
      else block = pushBlock(section, { kind: "ul", items: [bullet[1]] });
      continue;
    }
    const numbered = NUMBERED_RE.exec(line);
    if (numbered !== null) {
      if (section === null) throw new Error("Community Rules numbered list before the first section");
      if (block !== null && block.kind === "ol") block.items.push(`${numbered[1]} ${numbered[2]}`);
      else block = pushBlock(section, { kind: "ol", items: [`${numbered[1]} ${numbered[2]}`] });
      continue;
    }
    if (section === null) {
      introLines.push(line.trim());
    } else {
      block = pushBlock(section, { kind: "p", text: line.trim() });
    }
  }
  if (sections.length !== 11) {
    throw new Error(`Community Rules must have 11 sections, found ${sections.length}`);
  }
  return { title, updated, intro: introLines.join(" "), sections };
}

function renderBlock(block: CommunityRulesBlock, marker: number): string {
  if (block.kind === "p") {
    return `<p class="rules-p">${escapeHtml(block.text)}</p>`;
  }
  const items = block.items
    .map((item) => {
      if (block.kind === "ul") {
        return `<li><span class="rules-marker" aria-hidden="true">- </span>${escapeHtml(item)}</li>`;
      }
      const ordinal = item.slice(0, item.indexOf(" "));
      const rest = item.slice(item.indexOf(" ") + 1);
      return `<li><span class="rules-marker" aria-hidden="true">${escapeHtml(ordinal)} </span>${escapeHtml(rest)}</li>`;
    })
    // Newline between items keeps the dialog's textContent (and innerText)
    // identical to the source file after whitespace normalisation.
    .join("\n");
  const tag = block.kind === "ul" ? "ul" : "ol";
  return `<${tag} class="rules-list rules-list--${block.kind}" data-rules-block="${marker}">${items}</${tag}>`;
}

/** Inner content of the dialog body: updated line, intro and the 11 sections. */
export function renderCommunityRulesContent(doc: CommunityRulesDoc): string {
  const sections = doc.sections
    .map((section) => {
      const blocks = section.blocks.map((blk, i) => renderBlock(blk, i)).join("\n");
      return `<section class="rules-section">
<h3 class="rules-heading">${escapeHtml(section.headingText)}</h3>
${blocks}
</section>`;
    })
    .join("\n");
  return `<p class="rules-updated">${escapeHtml(doc.updated)}</p>
<p class="rules-intro">${escapeHtml(doc.intro)}</p>
${sections}`;
}

const CLOSE_ICON =
  '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';

/**
 * The Community Rules modal: native <dialog> with a fixed header (title +
 * close button at the top-right) and a body that is the ONLY scrolling region
 * (`.rules-dialog-body`). Without JavaScript the dialog is displayed in-flow
 * by CSS (see AUTH_CSS) so the rules stay readable. The close button is
 * `type="button"` because the dialog lives inside the sign-up <form>.
 */
export function renderCommunityRulesDialog(text: string = COMMUNITY_RULES_TEXT): string {
  const doc = parseCommunityRules(text);
  return `<dialog class="rules-dialog" id="community-rules" aria-labelledby="community-rules-title" data-rules-dialog>
<div class="rules-dialog-head">
<h2 class="rules-dialog-title" id="community-rules-title">${escapeHtml(doc.title)}</h2>
<button class="rules-dialog-close" type="button" data-rules-close aria-label="Close Community Rules">${CLOSE_ICON}</button>
</div>
<div class="rules-dialog-body" tabindex="0" data-rules-body>
${renderCommunityRulesContent(doc)}
</div>
</dialog>`;
}
