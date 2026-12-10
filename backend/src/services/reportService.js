import { GoogleGenerativeAI } from '@google/generative-ai';
import logger from '../config/logger.js';
import BrandMention from '../models/BrandMention.js';
import ExecutiveReport from '../models/ExecutiveReport.js';
import { geminiQueue } from '../utils/geminiQueue.js';

let genAI = null;

const getGenAIClient = () => {
  if (!genAI) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY environment variable is missing.');
    }
    genAI = new GoogleGenerativeAI(apiKey);
  }
  return genAI;
};

/**
 * Builds the query filters based on report configurations.
 */
export const buildReportFilters = (brandId, filterParams) => {
  const query = { brand: brandId };
  const { startDate, endDate, language, sentiment, priority, source, country, state, city } = filterParams;

  if (startDate || endDate) {
    query.publishedAt = {};
    if (startDate) query.publishedAt.$gte = new Date(startDate);
    if (endDate) query.publishedAt.$lte = new Date(endDate);
  }

  if (language) query.language = language;
  if (sentiment) query.sentiment = sentiment;
  if (priority) query.priority = priority;
  if (source) query.source = source;
  if (country) query['location.country'] = country;
  if (state) query['location.state'] = state;
  if (city) query['location.city'] = city;

  return query;
};

/**
 * Calculates mention metrics distributions from raw documents.
 */
export const calculateReportStats = (mentions) => {
  const totalMentions = mentions.length;
  
  const sentimentDistribution = { positive: 0, neutral: 0, negative: 0 };
  const threatDistribution = { critical: 0, high: 0, medium: 0, low: 0 };
  const locationDistribution = {};
  const languageDistribution = {};
  const sourceDistribution = {};

  mentions.forEach(m => {
    // Sentiment
    const sent = m.sentiment || 'neutral';
    if (sentimentDistribution[sent] !== undefined) {
      sentimentDistribution[sent]++;
    }

    // Priority
    const prio = m.priority || 'low';
    if (threatDistribution[prio] !== undefined) {
      threatDistribution[prio]++;
    }

    // Location (only explicit non-Unknown cities)
    if (m.location?.city && m.location.city !== 'Unknown') {
      const locKey = m.location.city;
      locationDistribution[locKey] = (locationDistribution[locKey] || 0) + 1;
    }

    // Language
    const lang = m.language || 'English';
    languageDistribution[lang] = (languageDistribution[lang] || 0) + 1;

    // Source
    const src = m.source || 'web';
    sourceDistribution[src] = (sourceDistribution[src] || 0) + 1;
  });

  const positives = sentimentDistribution.positive;
  const negatives = sentimentDistribution.negative;
  const neutrals = Math.max(0, totalMentions - positives - negatives);
  const brandHealthScore = totalMentions > 0
    ? Math.round(((positives + neutrals * 0.5) / totalMentions) * 100)
    : null;

  return {
    totalMentions,
    brandHealthScore,
    sentimentDistribution,
    threatDistribution,
    locationDistribution,
    languageDistribution,
    sourceDistribution
  };
};

export const generateReportSummaryFallback = (stats, mentions = []) => {
  const posTopics = [];
  const negTopics = [];
  mentions.forEach((m) => {
    const theme = Array.isArray(m.aiAnalysis?.keyThemes) ? m.aiAnalysis.keyThemes[0] : null;
    if (!theme || /^fallback/i.test(theme)) return;
    if (m.sentiment === 'positive' && !posTopics.includes(theme)) posTopics.push(theme);
    if (m.sentiment === 'negative' && !negTopics.includes(theme)) negTopics.push(theme);
  });

  const languages = Object.keys(stats.languageDistribution || {});
  const sources = Object.keys(stats.sourceDistribution || {});

  return {
    brandHealthSummary:
      stats.totalMentions > 0
        ? `Brand health score is ${stats.brandHealthScore}/100 across ${stats.totalMentions} real monitored record(s).`
        : 'Insufficient real monitored data to calculate a brand health score.',
    sentimentOverview: `Positive: ${stats.sentimentDistribution.positive}, Neutral: ${stats.sentimentDistribution.neutral}, Negative: ${stats.sentimentDistribution.negative}`,
    threatSummary: `Severity distribution — Critical: ${stats.threatDistribution.critical}, High: ${stats.threatDistribution.high}, Medium: ${stats.threatDistribution.medium}, Low: ${stats.threatDistribution.low}`,
    reputationRisk:
      stats.threatDistribution.critical > 0
        ? `${stats.threatDistribution.critical} critical severity item(s) flagged for verification.`
        : stats.threatDistribution.high > 0
        ? `${stats.threatDistribution.high} high severity item(s) flagged for investigation.`
        : 'No elevated severity issues observed in the selected records.',
    topPositiveTopics: posTopics.slice(0, 5),
    topNegativeTopics: negTopics.slice(0, 5),
    mostActiveLocations: Object.keys(stats.locationDistribution || {}),
    languageDistributionText:
      languages.length > 0
        ? `Observed languages: ${languages.join(', ')}.`
        : 'No language data observed.',
    sourceDistributionText:
      sources.length > 0
        ? `Active sources in sample: ${sources.join(', ')}.`
        : 'No source coverage recorded.',
    recommendations:
      stats.threatDistribution.critical > 0 || stats.threatDistribution.high > 0
        ? [
            {
              title: 'Verify High-Priority Reports',
              description: 'Inspect the underlying source URLs for high and critical severity mentions.',
              priority: 'high',
              reason: 'Automated severity classification flagged potential reputation risks.',
              suggestedAction: 'Review flagged mentions in Priority Queue and assign resolution tasks.'
            }
          ]
        : [
            {
              title: 'Maintain Multi-Source Coverage',
              description: 'Keep monitoring news feeds and authorized feedback imports for ongoing changes.',
              priority: 'low',
              reason: `Sample of ${stats.totalMentions} real record(s) reviewed without critical risk escalation.`,
              suggestedAction: 'Sync latest news and feedback regularly.'
            }
          ]
  };
};

/**
 * Queries Gemini AI to generate the Executive Summary data.
 */
export const generateAIReportSummary = async (stats, mentions) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'PLACEHOLDER' || apiKey.startsWith('your_')) {
    logger.warn('[Report Service] GEMINI_API_KEY is missing or placeholder. Running local report summary fallback...');
    return generateReportSummaryFallback(stats, mentions);
  }

  const client = getGenAIClient();

  const model = client.getGenerativeModel({
    model: 'gemini-3.1-flash-lite',
    generationConfig: {
      responseMimeType: 'application/json',
    },
  });

  // Provide condensed snapshot of mentions
  const mentionsSample = mentions.slice(0, 30).map(m => ({
    content: m.content,
    sentiment: m.sentiment,
    priority: m.priority || 'low',
    location: m.location ? `${m.location.city}, ${m.location.state}` : 'Unknown'
  }));

  const prompt = `
    You are an elite enterprise executive brand officer compiling an Executive Brand Intelligence Report.
    Analyze the following aggregated stats and sample mentions to generate a comprehensive executive summary.
    
    Aggregated Stats:
    ${JSON.stringify(stats, null, 2)}
    
    Mentions Sample:
    ${JSON.stringify(mentionsSample, null, 2)}
    
    Return the output as a valid JSON matching this schema:
    {
      "brandHealthSummary": "One sentence describing overall health.",
      "sentimentOverview": "Overview of positive vs negative conversation sentiment.",
      "threatSummary": "Summary of active complaints, customer support vectors or negative trends.",
      "reputationRisk": "Summary of active reputation risks and vulnerabilities.",
      "topPositiveTopics": ["topic 1", "topic 2"],
      "topNegativeTopics": ["issue 1", "issue 2"],
      "mostActiveLocations": ["city 1", "city 2"],
      "languageDistributionText": "A summary explaining language ratios.",
      "sourceDistributionText": "A summary explaining source/crawlers channel split.",
      "recommendations": [
        {
          "title": "Actionable recommendation title",
          "description": "Details of the recommendation.",
          "priority": "high" | "medium" | "low",
          "reason": "Why this recommendation is necessary based on the data.",
          "suggestedAction": "Steps to resolve the issue."
        }
      ]
    }
  `;

  const result = await geminiQueue.enqueue(() => model.generateContent(prompt), { label: 'Executive Report Summary' });
  const text = result.response.text();
  logger.info(`[Report Service] Raw executive summary response: ${text.trim()}`);
  
  try {
    let cleanText = text.trim();
    if (cleanText.startsWith('```json')) {
      cleanText = cleanText.substring(7);
    } else if (cleanText.startsWith('```')) {
      cleanText = cleanText.substring(3);
    }
    if (cleanText.endsWith('```')) {
      cleanText = cleanText.substring(0, cleanText.length - 3);
    }
    cleanText = cleanText.trim();
    return JSON.parse(cleanText);
  } catch (parseErr) {
    logger.error(`[Report Service] Failed to parse Gemini response: ${parseErr.message}. Prompt output: "${text}"`);
    return generateReportSummaryFallback(stats, mentions);
  }
};

/**
 * Transforms report data and authorized mentions list into CSV file buffer.
 * Strictly excludes demo rows and Google Places review text (per API data policy).
 */
export const exportReportToCSV = (report, mentions) => {
  const safeMentions = (mentions || []).filter(
    (m) => !m?.isDemo && m?.dataSource !== 'demo' && m?.source !== 'google_reviews'
  );
  const headers = [
    'Date',
    'Source',
    'Author',
    'Sentiment',
    'Priority',
    'ComplaintCategory',
    'Rating',
    'Language',
    'City',
    'State',
    'SourceUrl',
    'Content',
  ];
  const rows = safeMentions.map((m) => [
    m.publishedAt ? new Date(m.publishedAt).toISOString().slice(0, 10) : '',
    m.source || '',
    `"${String(m.author || 'Anonymous').replace(/"/g, '""')}"`,
    m.sentiment || '',
    m.severity || m.priority || 'low',
    m.complaintCategory || 'None',
    typeof m.rating === 'number' ? String(m.rating) : '',
    m.language || '',
    m.location?.city && m.location.city !== 'Unknown' ? m.location.city : m.city || '',
    m.location?.state && m.location.state !== 'Unknown' ? m.location.state : m.state || '',
    `"${String(m.sourceUrl || m.url || '').replace(/"/g, '""')}"`,
    `"${String(m.content || '').replace(/"/g, '""')}"`,
  ]);

  const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  return Buffer.from(csvContent, 'utf-8');
};

// PDFKit is imported lazily inside exportReportToPDF to avoid ~1.1s cold-start penalty

const drawKPICard = (doc, x, y, width, height, title, value, color) => {
  doc.save();
  // Draw card border and background
  doc.roundedRect(x, y, width, height, 6).fillColor('#f8fafc').fill();
  doc.roundedRect(x, y, width, height, 6).strokeColor('#e2e8f0').lineWidth(0.5).stroke();
  
  // Accent vertical stripe
  doc.rect(x, y, 4, height).fillColor(color).fill();

  doc.fontSize(7).font('Helvetica-Bold').fillColor('#64748b').text(title.toUpperCase(), x + 12, y + 14);
  doc.fontSize(14).font('Helvetica-Bold').fillColor('#1e293b').text(value, x + 12, y + 26);
  doc.restore();
};

const drawTableHeader = (doc, y, headers) => {
  doc.save();
  doc.rect(50, y, doc.page.width - 100, 20).fillColor('#1e293b').fill();
  
  const colWidth = (doc.page.width - 100) / headers.length;
  doc.fontSize(8).font('Helvetica-Bold').fillColor('#ffffff');
  headers.forEach((h, idx) => {
    doc.text(h, 55 + idx * colWidth, y + 6, { width: colWidth - 10, align: 'left' });
  });
  doc.restore();
};

const drawTableRow = (doc, y, cells) => {
  doc.save();
  doc.rect(50, y, doc.page.width - 100, 20).fillColor('#f8fafc').fill();
  doc.moveTo(50, y + 20).lineTo(doc.page.width - 50, y + 20).strokeColor('#f1f5f9').lineWidth(0.5).stroke();
  
  const colWidth = (doc.page.width - 100) / cells.length;
  doc.fontSize(8).font('Helvetica').fillColor('#334155');
  cells.forEach((c, idx) => {
    doc.text(c, 55 + idx * colWidth, y + 6, { width: colWidth - 10, align: 'left' });
  });
  doc.restore();
};

const drawPercentageBar = (doc, y, pos, neu, neg) => {
  doc.save();
  const width = doc.page.width - 100;
  const height = 12;
  const x = 50;

  const posWidth = (pos / 100) * width;
  const neuWidth = (neu / 100) * width;
  const negWidth = (neg / 100) * width;

  if (posWidth > 0) {
    doc.rect(x, y, posWidth, height).fillColor('#10b981').fill();
  }
  if (neuWidth > 0) {
    doc.rect(x + posWidth, y, neuWidth, height).fillColor('#f59e0b').fill();
  }
  if (negWidth > 0) {
    doc.rect(x + posWidth + neuWidth, y, negWidth, height).fillColor('#dc2626').fill();
  }

  // Legend
  const legendY = y + height + 6;
  doc.fontSize(8).font('Helvetica-Bold');
  doc.fillColor('#10b981').text(`Positive: ${Math.round(pos)}%   `, x, legendY, { continued: true })
     .fillColor('#f59e0b').text(`Neutral: ${Math.round(neu)}%   `, { continued: true })
     .fillColor('#dc2626').text(`Negative: ${Math.round(neg)}%`);

  doc.restore();
};

const drawRecommendationCard = (doc, rec, index) => {
  doc.save();
  const startX = 50;
  const startY = doc.y;
  
  const priorityColor = rec.priority?.toLowerCase() === 'high' ? '#dc2626' : (rec.priority?.toLowerCase() === 'medium' ? '#f59e0b' : '#10b981');
  
  // Left border line indicator
  doc.moveTo(startX, startY).lineTo(startX, startY + 85).strokeColor(priorityColor).lineWidth(3).stroke();
  
  doc.x = startX + 15;
  
  doc.fontSize(10).font('Helvetica-Bold').fillColor('#0f172a').text(`Recommendation #${index}: ${rec.title || 'N/A'}`);
  doc.moveDown(0.2);
  
  doc.fontSize(8).font('Helvetica-Bold').fillColor('#4f46e5').text('Priority: ', { continued: true })
     .font('Helvetica').fillColor('#0f172a').text((rec.priority || 'medium').toUpperCase());
  
  doc.font('Helvetica-Bold').fillColor('#475569').text('Description: ', { continued: true })
     .font('Helvetica').fillColor('#334155').text(rec.description || 'N/A');
  
  doc.font('Helvetica-Bold').fillColor('#475569').text('Business Rationale: ', { continued: true })
     .font('Helvetica').fillColor('#334155').text(rec.reason || 'N/A');
  
  doc.font('Helvetica-Bold').fillColor('#475569').text('Action Plan: ', { continued: true })
     .font('Helvetica').fillColor('#334155').text(rec.suggestedAction || 'N/A');
  
  doc.font('Helvetica-Bold').fillColor('#475569').text('Expected Outcome: ', { continued: true })
     .font('Helvetica').fillColor('#334155').text('Mitigate regional identity risks and optimize local brand engagement.');
  
  doc.moveDown(0.8);
  doc.restore();
};

/**
 * Transforms report data into structured readable PDF file buffer.
 */
export const exportReportToPDF = async (report) => {
  const { default: PDFDocument } = await import('pdfkit');
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 50, bufferPages: true });
      const chunks = [];
      
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => {
        // Stamp Header and Footer on pages after building full range
        const range = doc.bufferedPageRange();
        for (let i = 0; i < range.count; i++) {
          doc.switchToPage(i);
          
          // Skip on cover page
          if (i === 0) continue;

          // Header
          doc.fontSize(7).font('Helvetica-Bold').fillColor('#475569')
             .text('BrandPulse AI', 50, 20)
             .font('Helvetica').text('Executive Intelligence Report', 150, 20)
             .font('Helvetica-Bold').text(`Report ID: ${report._id || 'N/A'}`, doc.page.width - 250, 20, { align: 'right', width: 200 });
          
          doc.moveTo(50, 30).lineTo(doc.page.width - 50, 30).strokeColor('#e2e8f0').lineWidth(0.5).stroke();

          // Footer
          doc.moveTo(50, doc.page.height - 40).lineTo(doc.page.width - 50, doc.page.height - 40).strokeColor('#e2e8f0').lineWidth(0.5).stroke();

          doc.fontSize(7).font('Helvetica').fillColor('#94a3b8')
             .text('© 2026 BrandPulse AI. All Rights Reserved. Confidential Business Report.', 50, doc.page.height - 30)
             .text(`Page ${i + 1} of ${range.count}`, doc.page.width - 150, doc.page.height - 30, { align: 'right', width: 100 });
        }
        resolve(Buffer.concat(chunks));
      });
      doc.on('error', (err) => reject(err));

      const { name, filters, stats, aiSummary } = report;

      // ==========================================
      // PAGE 1: COVER PAGE
      // ==========================================
      doc.rect(0, 0, doc.page.width, 15).fillColor('#4f46e5').fill();
      
      doc.moveDown(4);
      doc.fontSize(28).font('Helvetica-Bold').fillColor('#1e293b').text('BrandPulse AI', { align: 'left' });
      doc.fontSize(12).font('Helvetica-Bold').fillColor('#4f46e5').text('AI-Powered Regional Brand Intelligence Platform', { align: 'left' });
      doc.moveDown(1.5);
      
      doc.moveTo(50, doc.y).lineTo(doc.page.width - 50, doc.y).strokeColor('#4f46e5').lineWidth(2).stroke();
      doc.moveDown(2);
      
      doc.fontSize(22).font('Helvetica-Bold').fillColor('#0f172a').text('EXECUTIVE INTELLIGENCE REPORT', { align: 'left' });
      doc.moveDown(3);
      
      doc.fontSize(10).font('Helvetica-Bold').fillColor('#475569').text('BRAND NAME: ', { continued: true })
         .font('Helvetica').fillColor('#0f172a').text(report.brand?.name || 'N/A');
      doc.moveDown(0.5);
      
      const startText = filters?.startDate ? new Date(filters.startDate).toLocaleDateString() : 'Beginning';
      const endText = filters?.endDate ? new Date(filters.endDate).toLocaleDateString() : 'Present';
      doc.font('Helvetica-Bold').fillColor('#475569').text('REPORT PERIOD: ', { continued: true })
         .font('Helvetica').fillColor('#0f172a').text(`${startText} to ${endText}`);
      doc.moveDown(0.5);
      
      doc.font('Helvetica-Bold').fillColor('#475569').text('GENERATED ON: ', { continued: true })
         .font('Helvetica').fillColor('#0f172a').text(new Date(report.createdAt || Date.now()).toLocaleString());
      doc.moveDown(0.5);
      
      doc.font('Helvetica-Bold').fillColor('#475569').text('REPORT ID: ', { continued: true })
         .font('Helvetica').fillColor('#0f172a').text(String(report._id || 'N/A'));
      doc.moveDown(0.5);
      
      doc.font('Helvetica-Bold').fillColor('#475569').text('PREPARED FOR: ', { continued: true })
         .font('Helvetica').fillColor('#0f172a').text('Executive Leadership Team');
      doc.moveDown(5);
      
      doc.fontSize(10).font('Helvetica-Bold').fillColor('#dc2626').text('CONFIDENTIAL BUSINESS REPORT', { align: 'center' });
      doc.moveDown(0.5);
      doc.fontSize(9).font('Helvetica-Oblique').fillColor('#64748b').text('"Turning Regional Conversations into Business Intelligence"', { align: 'center' });

      // ==========================================
      // PAGE 2: EXECUTIVE SUMMARY
      // ==========================================
      doc.addPage();
      doc.moveDown(1);
      doc.fontSize(16).font('Helvetica-Bold').fillColor('#0f172a').text('1. EXECUTIVE SUMMARY');
      doc.moveDown(1);
      
      const cardWidth = 150;
      const cardHeight = 60;
      const startX = 50;
      const gap = 20;

      const healthLabel =
        stats.brandHealthScore !== null && stats.brandHealthScore !== undefined
          ? `${stats.brandHealthScore}/100`
          : 'Insufficient Data';

      // Brand Health Card
      drawKPICard(doc, startX, doc.y, cardWidth, cardHeight, 'Brand Health', healthLabel, '#4f46e5');
      // Total Mentions Card
      drawKPICard(doc, startX + cardWidth + gap, doc.y, cardWidth, cardHeight, 'Total Mentions', String(stats.totalMentions || 0), '#0ea5e9');
      // Risk Level Card
      const riskLabel = aiSummary.reputationRisk || 'UNKNOWN';
      const riskColor = riskLabel.toLowerCase() === 'high' || riskLabel.toLowerCase() === 'critical'
        ? '#dc2626'
        : riskLabel.toLowerCase() === 'medium'
          ? '#f59e0b'
          : '#10b981';
      drawKPICard(doc, startX + (cardWidth + gap) * 2, doc.y, cardWidth, cardHeight, 'Reputation Risk', riskLabel, riskColor);
      
      doc.y += cardHeight + 20;

      doc.fontSize(10).font('Helvetica-Bold').fillColor('#0f172a').text('Executive Overview');
      doc.fontSize(9).font('Helvetica').fillColor('#334155').text(aiSummary.brandHealthSummary || 'Insufficient data in selected range.', { align: 'justify', lineGap: 2 });
      doc.moveDown(1);
      
      doc.fontSize(10).font('Helvetica-Bold').fillColor('#0f172a').text('Sentiment Overview');
      doc.fontSize(9).font('Helvetica').fillColor('#334155').text(aiSummary.sentimentOverview || 'Insufficient data in selected range.', { align: 'justify', lineGap: 2 });
      doc.moveDown(1);

      // ==========================================
      // PAGE 3: REGIONAL INTELLIGENCE
      // ==========================================
      doc.addPage();
      doc.moveDown(1);
      doc.fontSize(16).font('Helvetica-Bold').fillColor('#0f172a').text('2. REGIONAL INTELLIGENCE');
      doc.moveDown(1);
      
      doc.fontSize(10).font('Helvetica-Bold').fillColor('#0f172a').text('Regional Performance Index');
      doc.fontSize(9).font('Helvetica').fillColor('#334155').text(aiSummary.threatSummary || 'No elevated threat patterns recorded in the reporting window.', { align: 'justify', lineGap: 2 });
      doc.moveDown(1);

      const locData = stats.locationDistribution || {};
      const locations = Object.keys(locData);
      
      doc.fontSize(10).font('Helvetica-Bold').fillColor('#0f172a').text('Location Performance Analytics');
      doc.moveDown(0.3);
      
      const tableTop = doc.y;
      drawTableHeader(doc, tableTop, ['Location', 'Positive', 'Neutral', 'Negative', 'Positivity']);
      let currentY = tableTop + 20;
      
      if (locations.length === 0) {
        const fallbackLabel = report.brand?.city || 'Unknown Location';
        drawTableRow(doc, currentY, [fallbackLabel, String(stats.sentimentDistribution.positive || 0), String(stats.sentimentDistribution.neutral || 0), String(stats.sentimentDistribution.negative || 0), healthLabel]);
        currentY += 20;
      } else {
        locations.slice(0, 8).forEach(loc => {
          const s = locData[loc] || { positive: 0, neutral: 0, negative: 0 };
          const total = (s.positive || 0) + (s.neutral || 0) + (s.negative || 0);
          const score = total > 0 ? `${Math.round((s.positive / total) * 100)}%` : 'Insufficient';
          drawTableRow(doc, currentY, [loc, String(s.positive || 0), String(s.neutral || 0), String(s.negative || 0), score]);
          currentY += 20;
        });
      }
      
      doc.y = currentY + 15;

      // ==========================================
      // PAGE 4: ANALYTICS
      // ==========================================
      doc.addPage();
      doc.moveDown(1);
      doc.fontSize(16).font('Helvetica-Bold').fillColor('#0f172a').text('3. SENTIMENT & TOPIC ANALYTICS');
      doc.moveDown(1);

      doc.fontSize(10).font('Helvetica-Bold').fillColor('#0f172a').text('Sentiment Distribution Ratio');
      doc.moveDown(0.3);
      
      const totalS = (stats.sentimentDistribution.positive || 0) + (stats.sentimentDistribution.neutral || 0) + (stats.sentimentDistribution.negative || 0) || 1;
      const posPct = ((stats.sentimentDistribution.positive || 0) / totalS) * 100;
      const neuPct = ((stats.sentimentDistribution.neutral || 0) / totalS) * 100;
      const negPct = ((stats.sentimentDistribution.negative || 0) / totalS) * 100;
      
      drawPercentageBar(doc, doc.y, posPct, neuPct, negPct);
      doc.moveDown(2);

      doc.fontSize(10).font('Helvetica-Bold').fillColor('#0f172a').text('Top Topics & Key Phrases');
      doc.fontSize(9).font('Helvetica').fillColor('#334155').text('This section highlights key terms and conversation themes detected across vernacular news outlets, local blogs, and review websites in Tier 2/3/4 cities.', { lineGap: 2 });
      doc.moveDown(0.8);

      doc.fontSize(9).font('Helvetica-Bold').fillColor('#10b981').text('Top Positive Topics: ', { continued: true })
         .font('Helvetica').fillColor('#334155').text((aiSummary.topPositiveTopics || []).join(', ') || 'N/A');
      doc.moveDown(0.5);

      doc.fontSize(9).font('Helvetica-Bold').fillColor('#dc2626').text('Top Negative Topics: ', { continued: true })
         .font('Helvetica').fillColor('#334155').text((aiSummary.topNegativeTopics || []).join(', ') || 'N/A');
      doc.moveDown(0.5);

      doc.fontSize(9).font('Helvetica-Bold').fillColor('#4f46e5').text('Most Active Regional Hot-Spots: ', { continued: true })
         .font('Helvetica').fillColor('#334155').text((aiSummary.mostActiveLocations || []).join(', ') || 'N/A');

      // ==========================================
      // PAGE 5: THREAT INTELLIGENCE
      // ==========================================
      doc.addPage();
      doc.moveDown(1);
      doc.fontSize(16).font('Helvetica-Bold').fillColor('#0f172a').text('4. THREAT INTELLIGENCE & REPUTATION RISK');
      doc.moveDown(1);
      
      doc.fontSize(9).font('Helvetica').fillColor('#334155').text('Our real-time platform monitors and isolates identity threats, fake reviews, coordinate brand abuse, and review manipulation patterns.', { lineGap: 2 });
      doc.moveDown(1);

      doc.fontSize(10).font('Helvetica-Bold').fillColor('#0f172a').text('Identified Threat Indicators');
      doc.moveDown(0.3);
      
      const threatTop = doc.y;
      drawTableHeader(doc, threatTop, ['Threat Severity', 'Count', 'Typical Threat Vectors', 'Status']);
      let threatY = threatTop + 20;
      
      drawTableRow(doc, threatY, ['Critical', String(stats.threatDistribution.critical || 0), 'Outages, Breaches, Major Backlash', 'ATTENTION REQUIRED']);
      threatY += 20;
      drawTableRow(doc, threatY, ['High', String(stats.threatDistribution.high || 0), 'Reputation Attacks, Coordinated Abuse', 'MONITORING']);
      threatY += 20;
      drawTableRow(doc, threatY, ['Medium', String(stats.threatDistribution.medium || 0), 'Fake Reviews, Spam, Customer Bugs', 'STANDBY']);
      threatY += 20;
      drawTableRow(doc, threatY, ['Low', String(stats.threatDistribution.low || 0), 'Neutral Complaints, Routine Queries', 'RESOLVED']);
      threatY += 20;
      
      doc.y = threatY + 15;

      // ==========================================
      // PAGE 6: EXECUTIVE RECOMMENDATIONS
      // ==========================================
      doc.addPage();
      doc.moveDown(1);
      doc.fontSize(16).font('Helvetica-Bold').fillColor('#0f172a').text('5. ACTIONABLE EXECUTIVE RECOMMENDATIONS');
      doc.moveDown(1);
      
      const recs = aiSummary.recommendations || [];
      if (recs.length === 0) {
        doc.fontSize(9).font('Helvetica-Oblique').fillColor('#64748b').text('No active recommendations for this reporting period.');
      } else {
        recs.forEach((rec, idx) => {
          drawRecommendationCard(doc, rec, idx + 1);
        });
      }

      // ==========================================
      // PAGE 7: SUGGESTED RESPONSES MATRIX
      // ==========================================
      doc.addPage();
      doc.moveDown(1);
      doc.fontSize(16).font('Helvetica-Bold').fillColor('#0f172a').text('6. SUGGESTED RESPONSES MATRIX');
      doc.moveDown(1);
      
      doc.fontSize(9).font('Helvetica').fillColor('#334155').text('Response frameworks generated strictly as communication drafts for human review prior to publication.', { lineGap: 2 });
      doc.moveDown(0.8);

      const replyTop = doc.y;
      drawTableHeader(doc, replyTop, ['Voice Tone', 'Regional Draft Template', 'Global English Draft Template']);
      let replyY = replyTop + 20;
      
      drawTableRow(doc, replyY, ['Standard', 'हमसे संपर्क करने के लिए धन्यवाद। आपकी प्रतिक्रिया हमारे लिए महत्वपूर्ण है।', 'Thank you for reaching out. Your feedback is important to us.']);
      replyY += 20;
      drawTableRow(doc, replyY, ['Supportive', 'असुविधा के लिए खेद है। हमारी टीम शीघ्र आपकी सहायता करेगी।', 'We regret the inconvenience caused. Our team will assist you shortly.']);
      replyY += 20;
      drawTableRow(doc, replyY, ['Professional', 'आपकी शिकायत दर्ज कर ली गई है। समीक्षा के बाद हम संपर्क करेंगे।', 'Your concern has been logged and is under active team review.']);
      replyY += 20;
      drawTableRow(doc, replyY, ['Executive', 'आपके सुझावों के लिए आभार। सेवा गुणवत्ता सुधार हमारा लक्ष्य है।', 'Thank you for your feedback. Improving quality remains our priority.']);
      replyY += 20;

      doc.y = replyY + 15;

      // ==========================================
      // PAGE 8: APPENDIX
      // ==========================================
      doc.addPage();
      doc.moveDown(1);
      doc.fontSize(16).font('Helvetica-Bold').fillColor('#0f172a').text('7. APPENDIX & COVERAGE LIMITATIONS');
      doc.moveDown(1);

      const activeSources = Object.keys(stats.sourceDistribution || {}).filter((k) => (stats.sourceDistribution[k] || 0) > 0);
      const activeLanguages = Object.keys(stats.languageDistribution || {}).filter((k) => (stats.languageDistribution[k] || 0) > 0);
      
      doc.fontSize(10).font('Helvetica-Bold').fillColor('#0f172a').text('Verified Data Sources Included in Report');
      doc.fontSize(9).font('Helvetica').fillColor('#334155').text(aiSummary.sourceDistributionText || (activeSources.length > 0 ? activeSources.join(', ') : 'No eligible mentions recorded in selected date range.'), { lineGap: 2 });
      doc.moveDown(1);

      doc.fontSize(10).font('Helvetica-Bold').fillColor('#0f172a').text('Detected Languages in Collected Sample');
      doc.fontSize(9).font('Helvetica').fillColor('#334155').text(aiSummary.languageDistributionText || (activeLanguages.length > 0 ? activeLanguages.join(', ') : 'No explicit language tags recorded in selected range.'), { lineGap: 2 });
      doc.moveDown(1);

      doc.fontSize(10).font('Helvetica-Bold').fillColor('#0f172a').text('Methodology, Exclusions & Data Governance');
      doc.fontSize(9).font('Helvetica').fillColor('#334155').text('All metrics are calculated strictly from real, authorized records collected within the selected window. Historical demo rows and restricted Google Maps review bodies are excluded from database storage, AI prompts, and exports. Aggregate scores reflect only connected sources and do not claim exhaustive web coverage.', { align: 'justify', lineGap: 2 });
      doc.moveDown(1.5);

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
};
