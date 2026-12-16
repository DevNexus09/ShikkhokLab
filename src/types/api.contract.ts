/**
 * Compile-time check that the backend's response types (generated from its OpenAPI spec into
 * api.gen.ts by `npm run api:types`) match the frontend's own types. A mismatch fails `tsc -b`.
 */
import type { components } from './api.gen'
import type * as T from './index'

type S = components['schemas']
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false
type Check<Ok extends true> = Ok

export type ApiTypesMatchFrontend = [
  Check<Same<S['Teacher'], T.Teacher>>,
  Check<Same<S['Account'], T.Account>>,
  Check<Same<S['AdminSchool'], T.AdminSchool>>,
  Check<Same<S['AdminUser'], T.AdminUser>>,
  Check<Same<S['PilotSchool'], T.PilotSchool>>,
  Check<Same<S['FeedbackReport'], T.FeedbackReport>>,
  Check<Same<S['JobsOverview'], T.JobsOverview>>,
  Check<Same<S['SpendRow'], T.SpendRow>>,
  Check<Same<S['Photo'], T.Photo>>,
  Check<Same<S['PrintedSheet'], T.PrintedSheet>>,
  Check<Same<S['Team'], T.Team>>,
  Check<Same<S['MyInvite'], T.MyInvite>>,
  Check<Same<S['ImportResult'], T.ImportResult>>,
  Check<Same<S['ClassSection'], T.ClassSection>>,
  Check<Same<S['AppNotification'], T.AppNotification>>,
  Check<Same<S['Persona'], T.Persona>>,
  Check<Same<S['Misconception'], T.Misconception>>,
  Check<Same<S['BankSighting'], T.BankSighting>>,
  Check<Same<S['TestSummary'], T.TestSummary>>,
  Check<Same<S['DiagnosticTest'], T.DiagnosticTest>>,
  Check<Same<S['CheckResults'], T.CheckResults>>,
  Check<Same<S['ReadinessProgress'], T.ReadinessProgress>>,
  Check<Same<S['SessionSummary'], T.SessionSummary>>,
  Check<Same<S['PracticeProgress'], T.PracticeProgress>>,
  Check<Same<S['PracticeSession'], T.PracticeSession>>,
  Check<Same<S['NewLesson'], T.NewLesson>>,
  Check<Same<S['Lesson'], T.Lesson>>,
  Check<Same<S['SimScript'], T.SimScript>>,
  Check<Same<S['MentorInboxItem'], T.MentorInboxItem>>,
  Check<Same<S['MentorAgreement'], T.MentorAgreement>>,
  Check<Same<S['ReteachPack'], T.ReteachPack>>,
  Check<Same<S['ReteachText'], T.ReteachText>>,
  Check<Same<S['PackStatus'], T.PackStatus>>,
  Check<Same<S['PackEdit'], T.PackEdit>>,
  Check<Same<S['ReCheckRow'], T.ReCheckRow>>,
  Check<Same<S['ReCheck'], T.ReCheck>>,
  Check<Same<S['ReCheckDraft'], T.ReCheckDraft>>,
  Check<Same<S['ProveResults'], T.ProveResults>>,
  Check<Same<S['TeacherDashboard'], T.TeacherDashboard>>,
  Check<Same<S['PrincipalStats'], T.PrincipalStats>>,
  Check<Same<S['PrincipalSummary'], T.PrincipalSummary>>,
  Check<Same<S['SathiMessage'], T.SathiMessage>>,
  Check<Same<S['HelpSnippet'], T.HelpSnippet>>,
]
