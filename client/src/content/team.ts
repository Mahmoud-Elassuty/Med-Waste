export interface TeamMember {
  id: string;
  name: string;
  isLead?: boolean;
  linkedin?: string;
  /** Optional approved portrait path, for example /team/youssef-hamdy.webp. */
  portrait?: string;
}

// PLACEHOLDER: replace the remaining names and LinkedIn URLs with approved team details before launch.
// Only the team lead portrait has been supplied so far.
export const teamMembers: TeamMember[] = [
  { id: 'mahmoud-hassan', name: 'Mahmoud Hassan', isLead: true, linkedin: '#', portrait: '/team/mahmoud-hassan.jpg' },
  { id: 'mariam-fathy', name: 'Mariam Fathy', linkedin: '#' },
  { id: 'omar-khaled', name: 'Omar Khaled', linkedin: '#' },
  { id: 'nour-el-din-adel', name: 'Nour El-Din Adel', linkedin: '#' },
  { id: 'salma-ibrahim', name: 'Salma Ibrahim', linkedin: '#' },
  { id: 'ahmed-tarek', name: 'Ahmed Tarek', linkedin: '#' },
];
