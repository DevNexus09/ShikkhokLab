import type { Role } from './school'

export interface TeamMember {
  id: string
  name: string
  role: Role
  isAdmin: boolean
  mentorId?: string
}

export interface PendingInvite {
  id: string
  phone: string
  role: Role
}

/** Everyone in the school and the invitations not used yet. For school admins. */
export interface Team {
  members: TeamMember[]
  invites: PendingInvite[]
}

/** An invitation for the signed-in person's phone number. */
export interface MyInvite {
  id: string
  school: string
  role: Role
}
