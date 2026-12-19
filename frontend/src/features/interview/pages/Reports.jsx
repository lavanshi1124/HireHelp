
import React from "react";
import { useNavigate } from "react-router";
import { useInterview } from "../hooks/useInterview";
import "./reports.scss";

const Reports = () => {
    const { reports, loading } = useInterview();
    const navigate = useNavigate();

    if (loading) {
        return <main className="reports-page">Loading reports...</main>;
    }

    return (
        <div className="reports-page">
            <header className="reports-header">
                <h1>My <span>Interview Reports</span></h1>
                <p>View all your previously generated interview strategies.</p>
            </header>

            <button
                className="new-report-btn"
                onClick={() => navigate("/")}
            >
                + Generate New Report
            </button>

            {reports.length === 0 ? (
                <div className="empty-reports">
                    <h2>No reports yet!</h2>
                    <p>Generate your first personalized interview strategy.</p>
                </div>
            ) : (
                <div className="reports-grid">
                    {reports.map((report) => (
                        <div
                            className="report-card"
                            key={report._id}
                            onClick={() =>
                                navigate(`/interview/${report._id}`)
                            }
                        >
                            <h2>{report.title || "Untitled Position"}</h2>

                            <p>
                                Generated on{" "}
                                {new Date(report.createdAt).toLocaleDateString()}
                            </p>

                            <div className="report-score">
                                Match Score: {report.matchScore}%
                            </div>

                            <button>View Report →</button>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default Reports;