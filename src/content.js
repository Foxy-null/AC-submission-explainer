console.log('初期化完了')

function getSubmittedCode() {
	const codeElement = document.querySelector('pre[id^="for_copy"]');
	if (!codeElement) {
		throw new Error('提出コードが見つかりません');
	}
	return codeElement.textContent;
}

function getProblemUrl() {
	const link = document.querySelector('a[href*="/contests/"][href*="/tasks/"]');
	if (!link) throw new Error('問題リンクが見つかりません');
	return link.href;
}

function getContestNameFromUrl(url) {
	const contestPattern = /\/contests\/([^\/]+)/;
	const match = url.match(contestPattern);

	if (match && match[1]) {
		console.log('抽出されたコンテスト名:', match[1]);
		return { contestName: match[1] }; // 例: abc108, arc193 など
	}

	throw new Error('URLからコンテスト名を抽出できませんでした');
}


function getContestAndProblemName() {
	const thElements = Array.from(document.querySelectorAll('tr th'));
	const problemTh = thElements.find(th => th.textContent.includes('問題') || th.textContent.includes('Task'));
	if (!problemTh) {
		throw new Error('問題リンクが見つかりません');
	}

	const parentTr = problemTh.closest('tr');
	const linkElement = parentTr.querySelector('td a');

	const linkText = linkElement.textContent.trim();
	const match = linkText.match(/(.+)\s+-\s+(.+)/);

	if (!match) {
		throw new Error('コンテスト名と問題名の解析に失敗しました');
	}

	return {
		problemAlphabet: match[1].trim(),
		problemName: match[2].trim()
	};
}

function getTextBeforeProblemStatement(element) {
	const allTextNodes = [];
	const walker = document.createTreeWalker(
		element,
		NodeFilter.SHOW_TEXT,
		null,
		false
	);

	let node;
	let foundProblemStatement = false;
	let result = '';

	while ((node = walker.nextNode())) {
		const text = node.textContent;
		if (text.includes('problem statement')) {
			const parts = text.split('problem statement');
			result += parts[0];
			foundProblemStatement = true;
			break;
		} else {
			result += text;
		}
	}

	return result;
}


async function getProblemStatement(problemUrl) {
	try {
		const response = await fetch(problemUrl);
		const html = await response.text();

		const parser = new DOMParser();
		const doc = parser.parseFromString(html, 'text/html');

		const allSections = Array.from(doc.querySelectorAll('.lang-ja'));

		if (!allSections || allSections.length === 0) {
			throw new Error('問題文セクションが見つかりません');
		}

		console.log(`${allSections.length}個のセクションが見つかりました`);

		const container = document.createElement('div');

		allSections.forEach(section => {
			container.appendChild(section.cloneNode(true));
		});

		const turndownService = new TurndownService({
			headingStyle: 'atx',
			codeBlockStyle: 'fenced'
		});

		return turndownService.turndown(container.innerHTML);

	} catch (error) {
		throw new Error(`問題文の取得に失敗しました: ${error.message}`);
	}
}


async function generateTemplate(pattern) {
	try {
		const values = {};
		if (pattern.includes('{{提出コード}}')) values.提出コード = getSubmittedCode();

		if (pattern.includes('{{問題名}}') || pattern.includes('{{問題記号}}')) {
			const { problemName, problemAlphabet } = getContestAndProblemName();
			values.問題名 = problemName;
			values.問題記号 = problemAlphabet;
		}
		if (pattern.includes('{{コンテスト名}}') || pattern.includes('{{問題文}}')) {
			const url = getProblemUrl();
			if (pattern.includes('{{コンテスト名}}')) values.コンテスト名 = getContestNameFromUrl(url).contestName;
			if (pattern.includes('{{問題文}}')) values.問題文 = await getProblemStatement(url);
		}

		const template = pattern.replace(/\{\{([^{}]+)\}\}/g, (token, name) =>
			Object.hasOwn(values, name) ? values[name] : token
		);
		return { success: true, template };
	} catch (error) {
		console.log(`エラー: ${error.message}`);
		return { success: false, error: error.message };
	}
}

chrome.runtime.onMessage.addListener(function (request, sender, sendResponse) {
	console.log("メッセージ受信:", request);

	if (request.action === 'generateTemplate') {
		generateTemplate(request.template).then(result => {
			console.log("生成結果:", result);
			sendResponse(result);
		}).catch(error => {
			console.error("生成エラー:", error);
			sendResponse({ success: false, error: error.message });
		});
		return true;
	} else if (request.action === 'updateStatus') {
		document.getElementById('status').textContent = request.message;
		sendResponse({ success: true });
		return true;
	}
});


Element.prototype.contains = function (text) {
	return this.textContent.includes(text);
};
