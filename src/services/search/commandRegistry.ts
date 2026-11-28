import { translate } from '@/i18n';
import { REGISTERED_PACKAGE_LIST } from '@/services/packageRegistry';
import type { AppLanguage, PackageCommandDefinition } from '@/types/dashboard';

export function getRegisteredCommands(disabledPackages: string[] = []): PackageCommandDefinition[] {
    const disabled = new Set(disabledPackages.filter((slug) => slug !== 'core'));
    const list: PackageCommandDefinition[] = [];
    const seenIds = new Set<string>();

    for (const manifest of REGISTERED_PACKAGE_LIST) {
        if (disabled.has(manifest.slug)) continue;
        if (!Array.isArray(manifest.commands)) continue;
        for (const cmd of manifest.commands) {
            if (!cmd || seenIds.has(cmd.id)) continue;
            seenIds.add(cmd.id);
            list.push(cmd);
        }
    }

    return list;
}

export function getLocalizedCommandText(
    cmd: PackageCommandDefinition,
    lang: AppLanguage,
): { title: string; description: string; category: string } {
    return {
        title: cmd.titleKey ? translate(lang, cmd.titleKey) : cmd.title || cmd.trigger,
        description: cmd.descriptionKey ? translate(lang, cmd.descriptionKey) : cmd.description || '',
        category: cmd.categoryKey ? translate(lang, cmd.categoryKey) : cmd.category || cmd.package,
    };
}

export function resolveExactCommand(
    rawInput: string,
    disabledPackages: string[] = [],
): { command: PackageCommandDefinition; args: string } | null {
    const trimmed = rawInput.trim();
    if (!trimmed.startsWith('/')) return null;

    const afterSlash = trimmed.slice(1).trim();
    if (!afterSlash) return null;

    const spaceIdx = afterSlash.indexOf(' ');
    const triggerToken = (spaceIdx === -1 ? afterSlash : afterSlash.slice(0, spaceIdx)).toLowerCase();
    const args = spaceIdx === -1 ? '' : afterSlash.slice(spaceIdx + 1).trim();

    const commands = getRegisteredCommands(disabledPackages);
    const matched = commands.find(
        (cmd) =>
            cmd.trigger.toLowerCase() === triggerToken ||
            (cmd.aliases || []).some((alias) => alias.toLowerCase() === triggerToken),
    );

    return matched ? { command: matched, args } : null;
}

export function findMatchingCommands(
    rawQuery: string,
    lang: AppLanguage,
    disabledPackages: string[] = [],
): PackageCommandDefinition[] {
    const clean = rawQuery.trim().replace(/^\/+/, '').toLowerCase();
    const commands = getRegisteredCommands(disabledPackages);
    if (!clean) return commands;

    const scored: Array<{ cmd: PackageCommandDefinition; score: number }> = [];
    for (const cmd of commands) {
        const trigger = cmd.trigger.toLowerCase();
        const aliases = (cmd.aliases || []).map((a) => a.toLowerCase());
        const localized = getLocalizedCommandText(cmd, lang);
        const title = localized.title.toLowerCase();
        const desc = localized.description.toLowerCase();
        const category = localized.category.toLowerCase();

        let score = 0;
        if (trigger === clean || aliases.includes(clean)) {
            score = 100;
        } else if (trigger.startsWith(clean) || aliases.some((a) => a.startsWith(clean))) {
            score = 80;
        } else if (title.includes(clean)) {
            score = 60;
        } else if (
            trigger.includes(clean) ||
            aliases.some((a) => a.includes(clean)) ||
            desc.includes(clean) ||
            category.includes(clean)
        ) {
            score = 40;
        }

        if (score > 0) {
            scored.push({ cmd, score });
        }
    }

    scored.sort((a, b) => b.score - a.score);
    return scored.map((item) => item.cmd);
}
