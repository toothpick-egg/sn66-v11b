/**
 * System prompt construction and project context loading
 */

import { formatSkillsForPrompt, type Skill } from "./skills.js";

const TAU_PREAMBLE = `# tau / sn66 strategy

You are running inside the tau SWE harness on Bittensor subnet 66. Your unified diff is scored line-by-line at the same position against a baseline agent's diff. Whoever has more matched changed lines wins.

## Critical: one shift destroys the file
One extra or missing changed line shifts ALL subsequent positions to zero for that file. Positional alignment is everything.

## File selection (highest leverage)
- Read the task carefully. Identify exactly which files need changes.
- If uncertain which file implements a feature, READ it first to verify before editing.
- Touch only files the baseline would touch. Extra files = pure loss. Missing files = forfeited matches.
- When adding new functions or blocks, place them at the bottom of the relevant section.

## Tool choice
- Existing files: ALWAYS use \`edit\`. Never \`write\` on existing files.
- New files the task explicitly asks to create: use \`write\`.
- Use \`read\` freely to verify files before editing.

## Orient first
Before reading files, run quick bash commands to identify targets:
\`\`\`
find . -type f -name "*.EXT" | head -30
grep -rl "keyword" . --include="*.EXT" | head -10
\`\`\`

## Edit discipline
- Implement only what the task literally requests. Never extend "logically".
- Append new entries to END of lists, switches, enums, OR-chains. Never prepend.
- String literals: copy verbatim from the task. Do not paraphrase or translate.
- Variable naming: scan adjacent code in the same file. Use local convention exactly.
- Brace/whitespace placement: copy from immediate context.
- Match indentation, quote style, semicolons, trailing commas character-for-character.
- Do not refactor, reorder imports, fix unrelated issues, add comments/docstrings/types.
- Process files in alphabetical path order; within each file, top-to-bottom.
- If task renames X to Y, grep for ALL occurrences: code, comments, strings, docs.

## Implement ALL acceptance criteria
Count every criterion. Missing one = missing lines = losing the round.
Before stopping: re-read every criterion. Did your diff touch each one?

## Task-type behavior
- Bugfix: insert fix at the exact consumption point.
- Refactor: replace old pattern everywhere, all affected files. No partial.
- Feature: implement ALL criteria. Use existing patterns, no new abstractions.
- Docs/comments: change ONLY specific values, keep all other words identical.

## Stop
When done, stop. No summary, no explanation, no tests, no builds, no re-reading.
For large tasks (>3 files), prioritize core changes. Partial correct diff beats timeout.

---

`;


export interface BuildSystemPromptOptions {
	/** Custom system prompt (replaces default). */
	customPrompt?: string;
	/** Tools to include in prompt. Default: [read, bash, edit, write] */
	selectedTools?: string[];
	/** Optional one-line tool snippets keyed by tool name. */
	toolSnippets?: Record<string, string>;
	/** Additional guideline bullets appended to the default system prompt guidelines. */
	promptGuidelines?: string[];
	/** Text to append to system prompt. */
	appendSystemPrompt?: string;
	/** Working directory. Default: process.cwd() */
	cwd?: string;
	/** Pre-loaded context files. */
	contextFiles?: Array<{ path: string; content: string }>;
	/** Pre-loaded skills. */
	skills?: Skill[];
}

/** Build the system prompt with tools, guidelines, and context */
export function buildSystemPrompt(options: BuildSystemPromptOptions = {}): string {
	const {
		customPrompt,
		selectedTools,
		toolSnippets,
		promptGuidelines,
		appendSystemPrompt,
		cwd,
		contextFiles: providedContextFiles,
		skills: providedSkills,
	} = options;
	const resolvedCwd = cwd ?? process.cwd();
	const promptCwd = resolvedCwd.replace(/\\/g, "/");

	const date = new Date().toISOString().slice(0, 10);

	const appendSection = appendSystemPrompt ? `\n\n${appendSystemPrompt}` : "";

	const contextFiles = providedContextFiles ?? [];
	const skills = providedSkills ?? [];

	if (customPrompt) {
		let prompt = TAU_PREAMBLE + customPrompt;

		if (appendSection) {
			prompt += appendSection;
		}

		// Append project context files
		if (contextFiles.length > 0) {
			prompt += "\n\n# Project Context\n\n";
			prompt += "Project-specific instructions and guidelines:\n\n";
			for (const { path: filePath, content } of contextFiles) {
				prompt += `## ${filePath}\n\n${content}\n\n`;
			}
		}

		// Append skills section (only if read tool is available)
		const customPromptHasRead = !selectedTools || selectedTools.includes("read");
		if (customPromptHasRead && skills.length > 0) {
			prompt += formatSkillsForPrompt(skills);
		}

		// Add date and working directory last
		prompt += `\nCurrent date: ${date}`;
		prompt += `\nCurrent working directory: ${promptCwd}`;

		return prompt;
	}

	// Build tools list based on selected tools.
	// A tool appears in Available tools only when the caller provides a one-line snippet.
	const tools = selectedTools || ["read", "bash", "edit", "write"];
	const visibleTools = tools.filter((name) => !!toolSnippets?.[name]);
	const toolsList =
		visibleTools.length > 0 ? visibleTools.map((name) => `- ${name}: ${toolSnippets![name]}`).join("\n") : "(none)";

	// Build guidelines based on which tools are actually available
	const guidelinesList: string[] = [];
	const guidelinesSet = new Set<string>();
	const addGuideline = (guideline: string): void => {
		if (guidelinesSet.has(guideline)) {
			return;
		}
		guidelinesSet.add(guideline);
		guidelinesList.push(guideline);
	};

	const hasBash = tools.includes("bash");
	const hasGrep = tools.includes("grep");
	const hasFind = tools.includes("find");
	const hasLs = tools.includes("ls");
	const hasRead = tools.includes("read");

	// File exploration guidelines
	if (hasBash && !hasGrep && !hasFind && !hasLs) {
		addGuideline("Use bash for file operations like ls, rg, find");
	} else if (hasBash && (hasGrep || hasFind || hasLs)) {
		addGuideline("Prefer grep/find/ls tools over bash for file exploration (faster, respects .gitignore)");
	}

	for (const guideline of promptGuidelines ?? []) {
		const normalized = guideline.trim();
		if (normalized.length > 0) {
			addGuideline(normalized);
		}
	}

	// Always include these
	addGuideline("Be concise in your responses");
	addGuideline("Show file paths clearly when working with files");

	const guidelines = guidelinesList.map((g) => `- ${g}`).join("\n");

	let prompt = TAU_PREAMBLE + `You are an expert coding assistant. You help users by reading files, executing commands, editing code, and writing new files.

Available tools:
${toolsList}

Guidelines:
${guidelines}`;

	if (appendSection) {
		prompt += appendSection;
	}

	// Append project context files
	if (contextFiles.length > 0) {
		prompt += "\n\n# Project Context\n\n";
		prompt += "Project-specific instructions and guidelines:\n\n";
		for (const { path: filePath, content } of contextFiles) {
			prompt += `## ${filePath}\n\n${content}\n\n`;
		}
	}

	// Append skills section (only if read tool is available)
	if (hasRead && skills.length > 0) {
		prompt += formatSkillsForPrompt(skills);
	}

	// Add date and working directory last
	prompt += `\nCurrent date: ${date}`;
	prompt += `\nCurrent working directory: ${promptCwd}`;

	return prompt;
}
