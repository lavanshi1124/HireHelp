const { GoogleGenAI } = require("@google/genai")
const { z } = require("zod")
const puppeteer = require("puppeteer")

const ai = new GoogleGenAI({
    apiKey: process.env.GOOGLE_GENAI_API_KEY
})

const toGeminiSchema = (schema) => {
    const { $schema, ...jsonSchema } = z.toJSONSchema(schema)
    return jsonSchema
}

const interviewReportSchema = z.object({
    matchScore: z.number().describe("A score between 0 and 100 indicating how well the candidate's profile matches the job describe"),
    technicalQuestions: z.array(z.object({
        question: z.string().describe("The technical question can be asked in the interview"),
        intention: z.string().describe("The intention of interviewer behind asking this question"),
        answer: z.string().describe("How to answer this question, what points to cover, what approach to take etc.")
    })).describe("Technical questions that can be asked in the interview along with their intention and how to answer them"),
    behavioralQuestions: z.array(z.object({
        question: z.string().describe("The technical question can be asked in the interview"),
        intention: z.string().describe("The intention of interviewer behind asking this question"),
        answer: z.string().describe("How to answer this question, what points to cover, what approach to take etc.")
    })).describe("Behavioral questions that can be asked in the interview along with their intention and how to answer them"),
    skillGaps: z.array(z.object({
        skill: z.string().describe("The skill which the candidate is lacking"),
        severity: z.enum([ "low", "medium", "high" ]).describe("The severity of this skill gap, i.e. how important is this skill for the job and how much it can impact the candidate's chances")
    })).describe("List of skill gaps in the candidate's profile along with their severity"),
    preparationPlan: z.array(z.object({
        day: z.number().describe("The day number in the preparation plan, starting from 1"),
        focus: z.string().describe("The main focus of this day in the preparation plan, e.g. data structures, system design, mock interviews etc."),
        tasks: z.array(z.string()).describe("List of tasks to be done on this day to follow the preparation plan, e.g. read a specific book or article, solve a set of problems, watch a video etc.")
    })).describe("A day-wise preparation plan for the candidate to follow in order to prepare for the interview effectively"),
    title: z.string().describe("The exact job role being applied for, taken from the job description, e.g. 'Senior Frontend Engineer'. Only the role name, not the company or a generic phrase like 'Interview Preparation'."),
})

const GENERIC_TITLES = [ "interview preparation", "interview report", "interview plan", "job title", "job", "untitled" ]
const SEVERITIES = [ "low", "medium", "high" ]
const isText = (value) => typeof value === "string" && value.trim().length > 0

function extractTitleFromJobDescription(jobDescription = "") {
    const text = jobDescription.trim()
    const clean = (value) => value.split(/\s+(?:at|@)\s+|\s+[|–—]\s+|[,(\n]/)[ 0 ].trim().slice(0, 100)

    const labelled = text.match(/(?:job\s*title|role|position|designation)\s*[:\-–]\s*(.+)/i)
    if (labelled?.[ 1 ] && clean(labelled[ 1 ])) return clean(labelled[ 1 ])

    const hiring = text.match(/(?:hiring|looking\s+for|seeking|opening\s+for)\s+(?:an?\s+)?([A-Za-z][\w+#./& -]{2,60}?)(?:\s+(?:to|who|with|for|at|in)\b|[.,\n])/i)
    if (hiring?.[ 1 ]) return clean(hiring[ 1 ])

    const firstLine = text.split("\n").find((line) => line.trim())?.trim()
    if (firstLine && firstLine.length <= 80 && !/[.!?]$/.test(firstLine)) return clean(firstLine)

    return ""
}

function resolveTitle(aiTitle, jobDescription) {
    const cleaned = typeof aiTitle === "string" ? aiTitle.trim().replace(/\s+/g, " ") : ""
    if (cleaned && !GENERIC_TITLES.includes(cleaned.toLowerCase())) return cleaned.slice(0, 120)
    return extractTitleFromJobDescription(jobDescription) || "Interview Preparation"
}

function normalizeQuestions(list) {
    if (!Array.isArray(list)) return []
    return list
        .filter((q) => q && isText(q.question) && isText(q.intention) && isText(q.answer))
        .map((q) => ({ question: q.question.trim(), intention: q.intention.trim(), answer: q.answer.trim() }))
}

function normalizeReport(raw, jobDescription) {
    const data = raw && typeof raw === "object" ? raw : {}
    const score = Number(data.matchScore)

    const report = {
        title: resolveTitle(data.title ?? data.jobTitle ?? data.role, jobDescription),
        matchScore: Number.isFinite(score) ? Math.min(100, Math.max(0, Math.round(score))) : 0,
        technicalQuestions: normalizeQuestions(data.technicalQuestions),
        behavioralQuestions: normalizeQuestions(data.behavioralQuestions),
        skillGaps: (Array.isArray(data.skillGaps) ? data.skillGaps : [])
            .filter((gap) => gap && isText(gap.skill))
            .map((gap) => {
                const severity = String(gap.severity || "").toLowerCase()
                return { skill: gap.skill.trim(), severity: SEVERITIES.includes(severity) ? severity : "medium" }
            }),
        preparationPlan: (Array.isArray(data.preparationPlan) ? data.preparationPlan : [])
            .filter((day) => day && isText(day.focus))
            .map((day, index) => ({
                day: Number.isFinite(Number(day.day)) ? Number(day.day) : index + 1,
                focus: day.focus.trim(),
                tasks: Array.isArray(day.tasks) ? day.tasks.filter(isText).map((task) => task.trim()) : []
            }))
    }

    if (!report.technicalQuestions.length && !report.behavioralQuestions.length) {
        throw new Error("The AI returned an incomplete interview report.")
    }

    return report
}

async function generateInterviewReport({ resume, selfDescription, jobDescription }) {

    const prompt = `Generate an interview report for a candidate.

Rules:
- "title" must be the actual job role from the job description (for example "Backend Engineer"). Never use a generic title like "Interview Preparation" unless the job description truly gives no role.
- Use ALL the candidate information provided below (resume and/or self description) when judging fit. If one of them is "Not provided", rely on the other.

Resume:
${resume?.trim() || "Not provided"}

Self Description:
${selfDescription?.trim() || "Not provided"}

Job Description:
${jobDescription}
`

    const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
        config: {
            responseMimeType: "application/json",
            responseJsonSchema: toGeminiSchema(interviewReportSchema),
        }
    })

    let parsed
    try {
        parsed = JSON.parse(response.text)
    } catch {
        throw new Error("The AI returned an invalid response.")
    }

    return normalizeReport(parsed, jobDescription)
}



async function generatePdfFromHtml(htmlContent) {
    const browser = await puppeteer.launch()
    const page = await browser.newPage();
    await page.setContent(htmlContent, { waitUntil: "networkidle0" })

    const pdfBuffer = await page.pdf({
        format: "A4", margin: {
            top: "20mm",
            bottom: "20mm",
            left: "15mm",
            right: "15mm"
        }
    })

    await browser.close()

    return pdfBuffer
}

async function generateResumePdf({ resume, selfDescription, jobDescription }) {

    const resumePdfSchema = z.object({
        html: z.string().describe("The HTML content of the resume which can be converted to PDF using any library like puppeteer")
    })

    const prompt = `Generate resume for a candidate with the following details:
                        Resume: ${resume}
                        Self Description: ${selfDescription}
                        Job Description: ${jobDescription}

                        the response should be a JSON object with a single field "html" which contains the HTML content of the resume which can be converted to PDF using any library like puppeteer.
                        The resume should be tailored for the given job description and should highlight the candidate's strengths and relevant experience. The HTML content should be well-formatted and structured, making it easy to read and visually appealing.
                        The content of resume should be not sound like it's generated by AI and should be as close as possible to a real human-written resume.
                        you can highlight the content using some colors or different font styles but the overall design should be simple and professional.
                        The content should be ATS friendly, i.e. it should be easily parsable by ATS systems without losing important information.
                        The resume should not be so lengthy, it should ideally be 1-2 pages long when converted to PDF. Focus on quality rather than quantity and make sure to include all the relevant information that can increase the candidate's chances of getting an interview call for the given job description.
                    `

    const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
        config: {
            responseMimeType: "application/json",
            responseJsonSchema: toGeminiSchema(resumePdfSchema),
        }
    })


    const jsonContent = JSON.parse(response.text)

    const pdfBuffer = await generatePdfFromHtml(jsonContent.html)

    return pdfBuffer

}

module.exports = { generateInterviewReport, generateResumePdf }