import { readTemplate } from './template.mjs';

let generatedTemplate = '';

document.getElementById('optionsLink').addEventListener('click', (event) => {
	event.preventDefault();
	chrome.runtime.openOptionsPage();
});

function updateStatus(message) {
	const statusElement = document.getElementById('status');
	statusElement.textContent = message;
}

document.getElementById('generateTemplate').addEventListener('click', async () => {
	updateStatus('処理を開始します...');
	console.log('処理を開始します...');

	try {
		const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

		if (tab.url && !/^https:\/\/atcoder\.jp\/contests\/[^/]+\/submissions\/\d+\/?(?:[?#]|$)/.test(tab.url)) {
			updateStatus('AtCoderの提出ページを開いてください。');
			return;
		}
		const { text } = await readTemplate();
		const request = { action: 'generateTemplate', template: text };
		let result;
		try {
			result = await chrome.tabs.sendMessage(tab.id, request);
		} catch {
			await chrome.scripting.executeScript({
				target: { tabId: tab.id },
				files: ['turndown.min.js', 'content.js']
			});
			result = await chrome.tabs.sendMessage(tab.id, request);
		}

		if (!result.success) {
			updateStatus(`エラー: ${result.error}`);
			return;
		}
		generatedTemplate = result.template;
		const templateContentElement = document.getElementById('templateContent');
		templateContentElement.textContent = generatedTemplate;
		templateContentElement.style.display = 'block';

		document.getElementById('copyButton').disabled = false;
		document.getElementById('copyButton').hidden = false;
		updateStatus('プロンプトが生成されました！');
	} catch (error) {
		updateStatus(`エラー: ${error.message}`);
	}
});

document.getElementById('copyButton').addEventListener('click', async () => {
	try {
		await navigator.clipboard.writeText(generatedTemplate);
		updateStatus('プロンプトをクリップボードにコピーしました！');
	} catch (error) {
		updateStatus(`コピーに失敗しました: ${error.message}`);
	}
});

chrome.runtime.onMessage.addListener((message) => {
	if (message.action === 'updateStatus') {
		updateStatus(message.message);
	}
});
