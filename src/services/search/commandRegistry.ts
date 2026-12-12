import { translate } from '@/i18n';
import { REGISTERED_PACKAGE_LIST } from '@/services/packageRegistry';
import type { AppLanguage, PackageCommandDefinition } from '@/types/dashboard';

export function getRegisteredCommands(disabledPackages: string[] = []): PackageCommandDefinition[] {
    const disabled = new Set(disabledPackages.filter((slug) => slug !== 'core'));
    const list: PackageCommandDefinition[] = [];
    const seenIds = new Set<string>();

    for (const manifest of REGISTERED_PACKAGE_LIST) {
        if (disabled.has(manifest.slug)) {
            continue;
        }
        if (!Array.isArray(manifest.commands)) {
            continue;
        }
        for (const command of manifest.commands) {
            if (!command || seenIds.has(command.id)) {
                continue;
            }
            seenIds.add(command.id);
            list.push(command);
        }
    }

    return list;
}

export function getLocalizedCommandText(
    command: PackageCommandDefinition,
    lang: AppLanguage,
): { title: string; description: string; category: string } {
    return {
        title: command.titleKey
            ? translate(lang, command.titleKey)
            : command.title || command.trigger,
        description: command.descriptionKey
            ? translate(lang, command.descriptionKey)
            : command.description || '',
        category: command.categoryKey
            ? translate(lang, command.categoryKey)
            : command.category || command.package,
    };
}

export function resolveExactCommand(
    rawInput: string,
    disabledPackages: string[] = [],
): { command: PackageCommandDefinition; args: string } | null {
    const trimmed = rawInput.trim();
    if (!trimmed.startsWith('/')) {
        return null;
    }

    const afterSlash = trimmed.slice(1).trim();
    if (!afterSlash) {
        return null;
    }

    const spaceIndex = afterSlash.indexOf(' ');
    const triggerToken = (
        spaceIndex === -1 ? afterSlash : afterSlash.slice(0, spaceIndex)
    ).toLowerCase();
    const arguments_ = spaceIndex === -1 ? '' : afterSlash.slice(spaceIndex + 1).trim();

    const commands = getRegisteredCommands(disabledPackages);
    const matched = commands.find(
        (command) =>
            command.trigger.toLowerCase() === triggerToken ||
            (command.aliases || []).some((alias) => alias.toLowerCase() === triggerToken),
    );

    return matched ? { command: matched, args: arguments_ } : null;
}

export function findMatchingCommands(
    rawQuery: string,
    lang: AppLanguage,
    disabledPackages: string[] = [],
): PackageCommandDefinition[] {
    const clean = rawQuery.trim().replace(/^\/+/, '').toLowerCase();
    const commands = getRegisteredCommands(disabledPackages);
    if (!clean) {
        return commands;
    }

    const scored: Array<{ cmd: PackageCommandDefinition; score: number }> = [];
    for (const command of commands) {
        const trigger = command.trigger.toLowerCase();
        const aliases = (command.aliases || []).map((a) => a.toLowerCase());
        const localized = getLocalizedCommandText(command, lang);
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
            scored.push({ cmd: command, score });
        }
    }

    scored.sort((a, b) => b.score - a.score);
    return scored.map((item) => item.cmd);
}
