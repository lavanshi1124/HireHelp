const pdfParse = require("pdf-parse")
const { generateInterviewReport, generateResumePdf } = require("../services/ai.service")
const interviewReportModel = require("../models/interviewReport.Model")

async function generateInterViewReportController(req, res) {

    const jobDescription = typeof req.body?.jobDescription === "string"
        ? req.body.jobDescription.trim()
        : "";
    const selfDescription = typeof req.body?.selfDescription === "string"
        ? req.body.selfDescription.trim()
        : "";

    if (!jobDescription) {
        return res.status(400).json({
            message: "Job description is required."
        });
    }

    if (!req.file && !selfDescription) {
        return res.status(400).json({
            message: "Please upload a resume or provide a self-description."
        });
    }

    let resumeText = "";

    if (req.file) {
        if (req.file.buffer.subarray(0, 5).toString() !== "%PDF-") {
            return res.status(400).json({
                message: "The uploaded file is not a valid PDF."
            });
        }

        let parser
        try {
            parser = new pdfParse.PDFParse({ data: req.file.buffer })
            const result = await parser.getText();
            resumeText = result.text?.trim() || "";
        } catch (error) {
            console.error("PDF parsing failed:", error)
            return res.status(422).json({
                message: "We couldn't read this PDF. Upload a valid text-based PDF, or remove it and use the self-description instead."
            })
        } finally {
            if (parser) await parser.destroy().catch(() => { })
        }

        if (!resumeText) {
            return res.status(422).json({
                message: "No text could be found in this PDF (it may be a scanned image). Upload a text-based PDF, or remove it and use the self-description instead."
            })
        }
    }

    let report
    try {
        report = await generateInterviewReport({
            resume: resumeText,
            selfDescription,
            jobDescription
        })
    } catch (error) {
        console.error("AI generation failed:", error)
        return res.status(502).json({
            message: "The AI service couldn't generate your report right now. Please try again."
        })
    }

    try {
        const interviewReport = await interviewReportModel.create({
            user: req.user.id,
            title: report.title,
            jobDescription,
            resume: resumeText,
            selfDescription,
            matchScore: report.matchScore,
            technicalQuestions: report.technicalQuestions,
            behavioralQuestions: report.behavioralQuestions,
            skillGaps: report.skillGaps,
            preparationPlan: report.preparationPlan
        })

        return res.status(201).json({
            message: "Interview report generated successfully.",
            interviewReport
        })
    } catch (error) {
        console.error("Saving interview report failed:", error)
        if (error.name === "ValidationError") {
            return res.status(422).json({
                message: Object.values(error.errors).map((validationError) => validationError.message).join(", ")
            })
        }
        return res.status(500).json({ message: "Failed to save the interview report." })
    }

}


async function getInterviewReportByIdController(req, res) {

    const { interviewId } = req.params

    const interviewReport =
    await interviewReportModel.findOne({
        _id: interviewId,
        user: req.user.id
    });

    if (!interviewReport) {
        return res.status(404).json({
            message: "Interview report not found."
        })
    }

    res.status(200).json({
        message: "Interview report fetched successfully.",
        interviewReport
    })
}


async function getAllInterviewReportsController(req, res) {
    const interviewReports = await interviewReportModel.find({ user: req.user.id }).sort({ createdAt: -1 }).select("-resume -selfDescription -jobDescription -__v -technicalQuestions -behavioralQuestions -skillGaps -preparationPlan")

    res.status(200).json({
        message: "Interview reports fetched successfully.",
        interviewReports
    })
}


async function generateResumePdfController(req, res) {
    const { interviewReportId } = req.params

    const interviewReport =
    await interviewReportModel.findOne({
        _id: interviewReportId,
        user: req.user.id
    });
    
    if (!interviewReport) {
        return res.status(404).json({
            message: "Interview report not found."
        })
    }

    const { resume, jobDescription, selfDescription } = interviewReport

    const pdfBuffer = await generateResumePdf({ resume, jobDescription, selfDescription })

    res.set({
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename=resume_${interviewReportId}.pdf`
    })

    res.send(pdfBuffer)
}

module.exports = { generateInterViewReportController, getInterviewReportByIdController, getAllInterviewReportsController, generateResumePdfController }