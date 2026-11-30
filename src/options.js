import { defaultTemplate, isCapacityError, readTemplate, saveTemplate } from './template.mjs';

const form = document.querySelector('form');
const controls = form.querySelector('fieldset');
const editor = document.getElementById('template');
const status = document.getElementById('status');
const localNotice = '同期できる容量を超えたため、この端末に保存しました。';

try {
	const { text, area } = await readTemplate();
	editor.value = text;
	if (area === 'local') status.textContent = localNotice;
	controls.disabled = false;
} catch {
	status.textContent = '設定を読み込めませんでした。ページを開き直してください。';
}

document.getElementById('fields').addEventListener('click', (event) => {
	if (event.target.tagName !== 'BUTTON') return;
	editor.setRangeText(event.target.textContent, editor.selectionStart, editor.selectionEnd, 'end');
	editor.focus();
	status.textContent = '';
});

editor.addEventListener('input', () => { status.textContent = ''; });
document.getElementById('reset').addEventListener('click', () => {
	editor.value = defaultTemplate;
	status.textContent = '初期値に戻しました。「保存」で確定します。';
});

form.addEventListener('submit', async (event) => {
	event.preventDefault();
	const text = editor.value;
	if (!text.trim()) {
		status.textContent = 'テンプレートを入力してください。';
		editor.focus();
		return;
	}
	try {
		const area = await saveTemplate(text);
		if (editor.value !== text) return;
		status.textContent = area === 'local'
			? localNotice
			: '保存しました。Chromeの同期が有効な場合は、ほかの端末でも使用できます。';
	} catch (error) {
		if (editor.value !== text) return;
		status.textContent = isCapacityError(error)
			? 'この端末の保存容量も超えています。テンプレートを短くしてから保存してください。'
			: '保存できませんでした。少し待ってから、もう一度お試しください。';
	}
});
