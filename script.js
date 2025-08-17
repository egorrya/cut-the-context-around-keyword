/**
 * Context Extractor - Cut Context Around Keywords
 * Main application logic for file processing and context extraction
 */

class ContextExtractor {
	constructor() {
		this.fileContent = '';
		this.currentFile = null;
		this.initializeElements();
		this.bindEvents();
	}

	/**
	 * Initialize DOM elements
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
	 * Bind events to elements
	 */
	bindEvents() {
		this.elements.fileInput.addEventListener('change', (e) =>
			this.handleFileSelect(e)
		);
		this.elements.analyzeBtn.addEventListener('click', () =>
			this.extractContext()
		);
		this.elements.copyBtn.addEventListener('click', () => this.copyResults());
		this.elements.keywords.addEventListener('input', () =>
			this.validateInputs()
		);
	}

	/**
	 * Handle file selection
	 * @param {Event} event - file input change event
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
	 * Display file information
	 * @param {File} file - selected file
	 */
	displayFileInfo(file) {
		const sizeInKB = (file.size / 1024).toFixed(2);
		this.elements.fileName.textContent = `📄 ${file.name}`;
		this.elements.fileSize.textContent = `📏 ${sizeInKB} KB`;
		this.elements.fileInfo.style.display = 'block';
		this.elements.fileLabel.textContent = 'File Selected';
	}

	/**
	 * Reset file information
	 */
	resetFileInfo() {
		this.elements.fileInfo.style.display = 'none';
		this.elements.fileLabel.textContent = 'Choose File';
		this.currentFile = null;
		this.fileContent = '';
		this.validateInputs();
	}

	/**
	 * Load and read file content
	 * @param {File} file - file to read
	 */
	loadFile(file) {
		const reader = new FileReader();

		reader.onload = (e) => {
			this.fileContent = e.target.result;
			this.validateInputs();
			this.showSuccessMessage('File loaded successfully!');
		};

		reader.onerror = () => {
			this.showErrorMessage('Error reading file');
			this.resetFileInfo();
		};

		// Read file as text with UTF-8 encoding
		reader.readAsText(file, 'UTF-8');
	}

	/**
	 * Validate input data
	 */
	validateInputs() {
		const hasFile = this.fileContent.length > 0;
		const hasKeywords = this.elements.keywords.value.trim().length > 0;

		this.elements.analyzeBtn.disabled = !hasFile || !hasKeywords;
	}

	/**
	 * Main context extraction function
	 */
	extractContext() {
		if (!this.fileContent || !this.elements.keywords.value.trim()) {
			this.showErrorMessage('Please upload a file and specify keywords');
			return;
		}

		this.showLoadingState(true);

		try {
			// Get search settings
			const settings = this.getSearchSettings();

			// Perform search
			const results = this.searchKeywords(this.fileContent, settings);

			// Display results
			this.displayResults(results, settings.keywords);
		} catch (error) {
			this.showErrorMessage(`Extraction error: ${error.message}`);
		} finally {
			this.showLoadingState(false);
		}
	}

	/**
	 * Get search settings
	 * @returns {Object} search settings object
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
	 * Search keywords in text
	 * @param {string} content - file content
	 * @param {Object} settings - search settings
	 * @returns {Array} array of found matches
	 */
	searchKeywords(content, settings) {
		const allMatches = [];

		settings.keywords.forEach((keyword) => {
			const matches = this.findKeywordMatches(content, keyword, settings);
			allMatches.push(...matches);
		});

		// Sort by position in file
		return allMatches.sort((a, b) => a.index - b.index);
	}

	/**
	 * Search for a specific keyword
	 * @param {string} content - file content
	 * @param {string} keyword - keyword to search
	 * @param {Object} settings - search settings
	 * @returns {Array} array of matches for this keyword
	 */
	findKeywordMatches(content, keyword, settings) {
		const matches = [];
		let regexPattern = keyword;

		// Escape special regex characters
		regexPattern = regexPattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

		// Add word boundaries if needed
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

			// Prevent infinite loop for zero-length matches
			if (match.index === regex.lastIndex) {
				regex.lastIndex++;
			}
		}

		return matches;
	}

	/**
	 * Extract context around found keyword
	 * @param {string} content - file content
	 * @param {number} index - position of found keyword
	 * @param {number} keywordLength - keyword length
	 * @param {number} contextSize - context size
	 * @returns {Object} context object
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
	 * Get line number for given position
	 * @param {string} content - file content
	 * @param {number} index - position in file
	 * @returns {number} line number
	 */
	getLineNumber(content, index) {
		const beforeIndex = content.substring(0, index);
		return beforeIndex.split('\n').length;
	}

	/**
	 * Display search results
	 * @param {Array} matches - found matches
	 * @param {Array} keywords - searched keywords
	 */
	displayResults(matches, keywords) {
		if (matches.length === 0) {
			this.elements.results.value = `Keywords not found: ${keywords.join(
				', '
			)}`;
			this.elements.resultsCount.textContent = 'Found matches: 0';
			this.elements.copyBtn.style.display = 'none';
			return;
		}

		let resultText = `=== CONTEXT EXTRACTION RESULTS ===\n`;
		resultText += `File: ${this.currentFile.name}\n`;
		resultText += `Found matches: ${matches.length}\n`;
		resultText += `Keywords: ${keywords.join(', ')}\n`;
		resultText += `${'='.repeat(50)}\n\n`;

		matches.forEach((match, index) => {
			resultText += `${index + 1}. Keyword: "${match.keyword}"\n`;
			resultText += `   Line: ${match.line}\n`;
			resultText += `   Position: ${match.index}\n`;
			resultText += `   Context:\n`;
			resultText += `   ${'-'.repeat(40)}\n`;
			resultText += `   ${match.context.full}\n`;
			resultText += `   ${'-'.repeat(40)}\n\n`;
		});

		this.elements.results.value = resultText;
		this.elements.resultsCount.textContent = `Found matches: ${matches.length}`;
		this.elements.copyBtn.style.display = 'inline-block';
	}

	/**
	 * Copy results to clipboard
	 */
	async copyResults() {
		try {
			await navigator.clipboard.writeText(this.elements.results.value);
			this.showSuccessMessage('Results copied to clipboard!');
		} catch (error) {
			// Fallback for older browsers
			this.elements.results.select();
			document.execCommand('copy');
			this.showSuccessMessage('Results copied to clipboard!');
		}
	}

	/**
	 * Show loading state
	 * @param {boolean} isLoading - loading state
	 */
	showLoadingState(isLoading) {
		if (isLoading) {
			this.elements.analyzeBtn.classList.add('loading');
			this.elements.analyzeBtn.textContent = 'Extracting...';
			this.elements.analyzeBtn.disabled = true;
		} else {
			this.elements.analyzeBtn.classList.remove('loading');
			this.elements.analyzeBtn.textContent = '✂️ Extract Context';
			this.validateInputs();
		}
	}

	/**
	 * Show success message
	 * @param {string} message - message text
	 */
	showSuccessMessage(message) {
		this.showMessage(message, 'success');
	}

	/**
	 * Show error message
	 * @param {string} message - message text
	 */
	showErrorMessage(message) {
		this.showMessage(message, 'error');
	}

	/**
	 * Universal method for showing messages
	 * @param {string} message - message text
	 * @param {string} type - message type (success/error)
	 */
	showMessage(message, type) {
		// Create temporary notification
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

		// Remove notification after 3 seconds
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

// Initialize application after DOM load
document.addEventListener('DOMContentLoaded', () => {
	new ContextExtractor();
	console.log('✂️ Context Extractor initialized');
});

// Add CSS for notification animations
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
