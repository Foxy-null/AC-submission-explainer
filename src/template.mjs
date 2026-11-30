export const defaultTemplate = `{{コンテスト名}}の{{問題記号}}問題({{問題名}})の問題文を、一緒に与えられる提出コードをもとに分かりやすく解説してください。

### 解説してほしいコード
\`\`\`
{{提出コード}}
\`\`\`

{{問題文}}`;

export async function readTemplate() {
	const local = await chrome.storage.local.get('promptTemplate');
	if (typeof local.promptTemplate === 'string') {
		return { text: local.promptTemplate, area: 'local' };
	}
	const synced = await chrome.storage.sync.get('promptTemplate');
	return { text: synced.promptTemplate ?? defaultTemplate, area: 'sync' };
}

export function isCapacityError(error) {
	return /\b(?:kQuotaBytes(?:PerItem)?|QUOTA_BYTES(?:_PER_ITEM)?)\b/.test(error.message);
}

export function saveTemplate(text) {
	// 設定を複数のタブで開いても、保存とローカル版の削除は一組で行う。
	return navigator.locks.request('savePromptTemplate', async () => {
		try {
			await chrome.storage.sync.set({ promptTemplate: text });
		} catch (error) {
			if (!isCapacityError(error)) throw error;
			await chrome.storage.local.set({ promptTemplate: text });
			return 'local';
		}
		await chrome.storage.local.remove('promptTemplate');
		return 'sync';
	});
}
