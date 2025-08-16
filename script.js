/**
 * Анализатор кода вокруг ключевых слов
 * Основная логика приложения для обработки файлов и поиска контекста
 */

class CodeAnalyzer {
	constructor() {
		this.fileContent = '';
		this.currentFile = null;
		this.initializeElements();
		this.bindEvents();
	}

	/**
	 * Инициализация элементов DOM
	 */
	initializeElements() {
		this.elements = {
			fileInput: document.getElementById('fileInput'),
			fileLabel: document.getElementById('fileLabel'),
			fileInfo: document.getElementById('fileInfo'),
			fileName: document.getElementById('fileName'),
			fileSize: document.getElementById('fileSize'),
			keywords: document.getElementById('keywords'),
			contextSize: document.getElementById('contextSize'),
			caseSensitive: document.getElementById('caseSensitive'),
			wholeWords: document.getElementById('wholeWords'),
			analyzeBtn: document.getElementById('analyzeBtn'),
			results: document.getElementById('results'),
			resultsCount: document.getElementById('resultsCount'),
			copyBtn: document.getElementById('copyBtn'),
		};
	}

	/**
	 * Привязка событий к элементам
	 */
	bindEvents() {
		this.elements.fileInput.addEventListener('change', (e) =>
			this.handleFileSelect(e)
		);
		this.elements.analyzeBtn.addEventListener('click', () =>
			this.analyzeCode()
		);
		this.elements.copyBtn.addEventListener('click', () => this.copyResults());
		this.elements.keywords.addEventListener('input', () =>
			this.validateInputs()
		);
	}

	/**
	 * Обработка выбора файла
	 * @param {Event} event - событие изменения input файла
	 */
	handleFileSelect(event) {
		const file = event.target.files[0];
		if (!file) {
			this.resetFileInfo();
			return;
		}

		this.currentFile = file;
		this.displayFileInfo(file);
		this.loadFile(file);
	}

	/**
	 * Отображение информации о файле
	 * @param {File} file - выбранный файл
	 */
	displayFileInfo(file) {
		const sizeInKB = (file.size / 1024).toFixed(2);
		this.elements.fileName.textContent = `📄 ${file.name}`;
		this.elements.fileSize.textContent = `📏 ${sizeInKB} KB`;
		this.elements.fileInfo.style.display = 'block';
		this.elements.fileLabel.textContent = 'Файл выбран';
	}

	/**
	 * Сброс информации о файле
	 */
	resetFileInfo() {
		this.elements.fileInfo.style.display = 'none';
		this.elements.fileLabel.textContent = 'Выберите файл';
		this.currentFile = null;
		this.fileContent = '';
		this.validateInputs();
	}

	/**
	 * Загрузка и чтение содержимого файла
	 * @param {File} file - файл для чтения
	 */
	loadFile(file) {
		const reader = new FileReader();

		reader.onload = (e) => {
			this.fileContent = e.target.result;
			this.validateInputs();
			this.showSuccessMessage('Файл успешно загружен!');
		};

		reader.onerror = () => {
			this.showErrorMessage('Ошибка при чтении файла');
			this.resetFileInfo();
		};

		// Читаем файл как текст с автоопределением кодировки
		reader.readAsText(file, 'UTF-8');
	}

	/**
	 * Валидация входных данных
	 */
	validateInputs() {
		const hasFile = this.fileContent.length > 0;
		const hasKeywords = this.elements.keywords.value.trim().length > 0;

		this.elements.analyzeBtn.disabled = !hasFile || !hasKeywords;
	}

	/**
	 * Основная функция анализа кода
	 */
	analyzeCode() {
		if (!this.fileContent || !this.elements.keywords.value.trim()) {
			this.showErrorMessage(
				'Необходимо загрузить файл и указать ключевые слова'
			);
			return;
		}

		this.showLoadingState(true);

		try {
			// Получаем настройки поиска
			const settings = this.getSearchSettings();

			// Выполняем поиск
			const results = this.searchKeywords(this.fileContent, settings);

			// Отображаем результаты
			this.displayResults(results, settings.keywords);
		} catch (error) {
			this.showErrorMessage(`Ошибка при анализе: ${error.message}`);
		} finally {
			this.showLoadingState(false);
		}
	}

	/**
	 * Получение настроек поиска
	 * @returns {Object} объект с настройками поиска
	 */
	getSearchSettings() {
		const keywordsText = this.elements.keywords.value.trim();
		const keywords = keywordsText
			.split(',')
			.map((k) => k.trim())
			.filter((k) => k.length > 0);

		return {
			keywords: keywords,
			contextSize: parseInt(this.elements.contextSize.value),
			caseSensitive: this.elements.caseSensitive.checked,
			wholeWords: this.elements.wholeWords.checked,
		};
	}

	/**
	 * Поиск ключевых слов в тексте
	 * @param {string} content - содержимое файла
	 * @param {Object} settings - настройки поиска
	 * @returns {Array} массив найденных совпадений
	 */
	searchKeywords(content, settings) {
		const allMatches = [];

		settings.keywords.forEach((keyword) => {
			const matches = this.findKeywordMatches(content, keyword, settings);
			allMatches.push(...matches);
		});

		// Сортируем по позиции в файле
		return allMatches.sort((a, b) => a.index - b.index);
	}

	/**
	 * Поиск конкретного ключевого слова
	 * @param {string} content - содержимое файла
	 * @param {string} keyword - ключевое слово
	 * @param {Object} settings - настройки поиска
	 * @returns {Array} массив совпадений для данного слова
	 */
	findKeywordMatches(content, keyword, settings) {
		const matches = [];
		let regexPattern = keyword;

		// Экранируем специальные символы регулярных выражений
		regexPattern = regexPattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

		// Добавляем границы слов если нужно
		if (settings.wholeWords) {
			regexPattern = `\\b${regexPattern}\\b`;
		}

		const flags = settings.caseSensitive ? 'g' : 'gi';
		const regex = new RegExp(regexPattern, flags);

		let match;
		while ((match = regex.exec(content)) !== null) {
			const context = this.extractContext(
				content,
				match.index,
				keyword.length,
				settings.contextSize
			);

			matches.push({
				keyword: keyword,
				index: match.index,
				line: this.getLineNumber(content, match.index),
				context: context,
				matchedText: match[0],
			});

			// Предотвращаем бесконечный цикл для нулевой длины совпадений
			if (match.index === regex.lastIndex) {
				regex.lastIndex++;
			}
		}

		return matches;
	}

	/**
	 * Извлечение контекста вокруг найденного слова
	 * @param {string} content - содержимое файла
	 * @param {number} index - позиция найденного слова
	 * @param {number} keywordLength - длина ключевого слова
	 * @param {number} contextSize - размер контекста
	 * @returns {Object} объект с контекстом
	 */
	extractContext(content, index, keywordLength, contextSize) {
		const start = Math.max(0, index - contextSize);
		const end = Math.min(content.length, index + keywordLength + contextSize);

		const beforeKeyword = content.substring(start, index);
		const keyword = content.substring(index, index + keywordLength);
		const afterKeyword = content.substring(index + keywordLength, end);

		return {
			before: beforeKeyword,
			keyword: keyword,
			after: afterKeyword,
			full: content.substring(start, end),
		};
	}

	/**
	 * Определение номера строки для заданной позиции
	 * @param {string} content - содержимое файла
	 * @param {number} index - позиция в файле
	 * @returns {number} номер строки
	 */
	getLineNumber(content, index) {
		const beforeIndex = content.substring(0, index);
		return beforeIndex.split('\n').length;
	}

	/**
	 * Отображение результатов поиска
	 * @param {Array} matches - найденные совпадения
	 * @param {Array} keywords - искомые ключевые слова
	 */
	displayResults(matches, keywords) {
		if (matches.length === 0) {
			this.elements.results.value = `Ключевые слова не найдены: ${keywords.join(
				', '
			)}`;
			this.elements.resultsCount.textContent = 'Найдено совпадений: 0';
			this.elements.copyBtn.style.display = 'none';
			return;
		}

		let resultText = `=== РЕЗУЛЬТАТЫ АНАЛИЗА ===\n`;
		resultText += `Файл: ${this.currentFile.name}\n`;
		resultText += `Найдено совпадений: ${matches.length}\n`;
		resultText += `Ключевые слова: ${keywords.join(', ')}\n`;
		resultText += `${'='.repeat(50)}\n\n`;

		matches.forEach((match, index) => {
			resultText += `${index + 1}. Ключевое слово: "${match.keyword}"\n`;
			resultText += `   Строка: ${match.line}\n`;
			resultText += `   Позиция: ${match.index}\n`;
			resultText += `   Контекст:\n`;
			resultText += `   ${'-'.repeat(40)}\n`;
			resultText += `   ${match.context.full}\n`;
			resultText += `   ${'-'.repeat(40)}\n\n`;
		});

		this.elements.results.value = resultText;
		this.elements.resultsCount.textContent = `Найдено совпадений: ${matches.length}`;
		this.elements.copyBtn.style.display = 'inline-block';
	}

	/**
	 * Копирование результатов в буфер обмена
	 */
	async copyResults() {
		try {
			await navigator.clipboard.writeText(this.elements.results.value);
			this.showSuccessMessage('Результаты скопированы в буфер обмена!');
		} catch (error) {
			// Fallback для старых браузеров
			this.elements.results.select();
			document.execCommand('copy');
			this.showSuccessMessage('Результаты скопированы в буфер обмена!');
		}
	}

	/**
	 * Отображение состояния загрузки
	 * @param {boolean} isLoading - состояние загрузки
	 */
	showLoadingState(isLoading) {
		if (isLoading) {
			this.elements.analyzeBtn.classList.add('loading');
			this.elements.analyzeBtn.textContent = 'Анализируем...';
			this.elements.analyzeBtn.disabled = true;
		} else {
			this.elements.analyzeBtn.classList.remove('loading');
			this.elements.analyzeBtn.textContent = '🔍 Анализировать';
			this.validateInputs();
		}
	}

	/**
	 * Показ сообщения об успехе
	 * @param {string} message - текст сообщения
	 */
	showSuccessMessage(message) {
		this.showMessage(message, 'success');
	}

	/**
	 * Показ сообщения об ошибке
	 * @param {string} message - текст сообщения
	 */
	showErrorMessage(message) {
		this.showMessage(message, 'error');
	}

	/**
	 * Универсальный метод показа сообщений
	 * @param {string} message - текст сообщения
	 * @param {string} type - тип сообщения (success/error)
	 */
	showMessage(message, type) {
		// Создаем временное уведомление
		const notification = document.createElement('div');
		notification.textContent = message;
		notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            padding: 15px 25px;
            border-radius: 8px;
            color: white;
            font-weight: 500;
            z-index: 1000;
            animation: slideIn 0.3s ease-out;
            background: ${type === 'success' ? '#28a745' : '#dc3545'};
        `;

		document.body.appendChild(notification);

		// Удаляем уведомление через 3 секунды
		setTimeout(() => {
			notification.style.animation = 'slideOut 0.3s ease-out';
			setTimeout(() => {
				if (notification.parentNode) {
					notification.parentNode.removeChild(notification);
				}
			}, 300);
		}, 3000);
	}
}

// Инициализация приложения после загрузки DOM
document.addEventListener('DOMContentLoaded', () => {
	new CodeAnalyzer();
	console.log('🔍 Анализатор кода инициализирован');
});

// Добавляем CSS для анимаций уведомлений
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from {
            transform: translateX(100%);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    
    @keyframes slideOut {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(100%);
            opacity: 0;
        }
    }
`;
document.head.appendChild(style);
