export type Role = 'teacher' | 'newTeacher' | 'mentor' | 'principal'

export interface Teacher {
  id: string
  name: string
  nameBn: string
  role: Role
  school: string
  subject: string
  yearsTeaching: number
  sectionIds: string[]
  mentorId?: string
}

export interface Student {
  id: string
  roll: number
  name: string
  sectionId: string
}

export interface ClassSection {
  id: string
  classLevel: number
  section: string
  name: string
  school: string
  teacherId: string
  students: Student[]
}
