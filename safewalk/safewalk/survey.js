const SURVEY_STORAGE_KEY = "safewalk_survey_reports_v1";
const RATING_OVERRIDE_KEY = "safewalk_rating_overrides_v1";

const SURVEY_QUESTIONS = [
  {
    id: "q1",
    text: "1. Was the lighting good? (1 = Very poor, 5 = Very good)"
  },
  {
    id: "q2",
    text: "2. Are there any tambays around? If yes, rate how safe you felt (1 to 5)"
  },
  {
    id: "q3",
    text: "3. How accessible are the houses in the event of being attacked? (1 to 5)"
  }
];

function submitSurveyReport(walkedRoadIds, answers, ratingsMap) {
  const avgOneToFive = (answers.q1 + answers.q2 + answers.q3) / 3;
  const submittedScore = Math.round(((avgOneToFive - 1) / 4) * 100);

  const existingReports = JSON.parse(localStorage.getItem(SURVEY_STORAGE_KEY) || "[]");
  const newReport = {
    timestamp: new Date().toISOString(),
    roadIds: walkedRoadIds,
    answers,
    submittedScore
  };
  existingReports.push(newReport);
  localStorage.setItem(SURVEY_STORAGE_KEY, JSON.stringify(existingReports));

  const overrides = JSON.parse(localStorage.getItem(RATING_OVERRIDE_KEY) || "{}");

  walkedRoadIds.forEach((roadId) => {
    const current = ratingsMap[roadId] || { score: null, reportCount: 0 };
    let updatedScore;
    const updatedCount = current.reportCount + 1;

    if (current.score === null || current.reportCount === 0) {
      updatedScore = submittedScore;
    } else {
      updatedScore = Math.round(
        (current.score * current.reportCount + submittedScore) / updatedCount
      );
    }

    ratingsMap[roadId] = {
      score: updatedScore,
      reportCount: updatedCount
    };
    overrides[roadId] = ratingsMap[roadId];
  });

  localStorage.setItem(RATING_OVERRIDE_KEY, JSON.stringify(overrides));

  return {
    submittedScore,
    totalSavedReports: existingReports.length
  };
}

function applySavedRatingOverrides(ratingsMap) {
  const overrides = JSON.parse(localStorage.getItem(RATING_OVERRIDE_KEY) || "{}");
  Object.entries(overrides).forEach(([roadId, data]) => {
    ratingsMap[roadId] = data;
  });
}
