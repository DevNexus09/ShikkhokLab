# Running the pilot

5–10 schools, weeks 21–26. The aim is enough evidence to decide on general release.

## Before a school starts

1. The head teacher signs [consent-school.md](consent-school.md). **A lawyer checks all three forms first.**
2. Parents get [notice-parents.md](notice-parents.md) at least a week before the first test. Keep a list of
   the students whose parents said no: their sheets are not photographed.
3. Optional, and never a condition for joining: [consent-quality-checks.md](consent-quality-checks.md).
4. The school's admin signs up, records the consent in Settings, and imports the classes with
   [class-list.csv](class-list.csv) (save it from a spreadsheet as CSV, UTF-8).
5. Set the school's monthly AI budget in `/app/admin`.
6. Hold the [one-hour training](training.md). Every teacher leaves with the [guide](teacher-guide.bn.md).

## Every week, 30 minutes

| Look at                      | Where                        | Act when                                                    |
| ---------------------------- | ---------------------------- | ----------------------------------------------------------- |
| Notes from teachers          | `/app/admin`, Feedback       | Anything still "New". Screenshots are deleted after 30 days |
| Active teachers, full loops  | `/app/admin`, Pilot          | A school with nobody active: phone them, do not email       |
| AI cost per teacher          | `/app/admin`, Pilot          | Above the agreed budget                                     |
| Failed jobs, missed promises | `/app/admin`, Jobs           | Any                                                         |
| Incidents                    | The log in `docs/RUNBOOK.md` | An action is still open                                     |

Write the Pilot figures down each week: the console shows now, not a history.

Every second week: run the "Quality checks" workflow, and write its figures next to the last ones.

In weeks 3 and 6, ask every teacher, on paper and without a name: "How satisfied are you with Shikkhok Lab,
from 1 to 5?" and "What nearly made you stop?". The app does not ask this.

## Go or no-go for general release

| Needed                                          | Where it comes from                                               | Result |
| ----------------------------------------------- | ----------------------------------------------------------------- | ------ |
| At least 70% of teachers finished one full loop | `/app/admin`, Pilot                                               |        |
| E1 to E5 still meet their thresholds            | Quality checks; E1 also needs whole sheets labelled by two people |        |
| No student data exposed                         | Incident log                                                      |        |
| AI cost per teacher per month within the budget | `/app/admin`, Pilot                                               |        |
| Teachers at least 4 out of 5 satisfied          | The paper question, week 6                                        |        |

## Content that people must check

- [review-chapters.md](review-chapters.md): the textbook chapters in the misconception bank are placeholders.
- [review-personas.md](review-personas.md): do the AI students sound like real Class 7 students?
- The Bangla in this folder and in the app was not written by a teacher. Have two teachers read it.
