import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { marked } from 'marked';
import { NoteService } from '../../core/services/note.service';
import { Note } from '../../core/models/note.model';

@Component({
  selector: 'app-notes',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './notes.component.html',
  styleUrl: './notes.component.scss'
})
export class NotesComponent implements OnInit {
  private noteService = inject(NoteService);

  notes: Note[] = [];
  loading = true;
  selected: Note | null = null;     // null = creating a new note
  showPreview = false;
  form = { title: '', content: '' };

  ngOnInit(): void {
    this.noteService.list().subscribe({
      next: (notes) => {
        this.notes = notes;
        if (notes.length) { this.select(notes[0]); }
        this.loading = false;
      },
      error: () => { this.loading = false; }
    });
  }

  newNote(): void {
    this.selected = null;
    this.form = { title: '', content: '' };
    this.showPreview = false;
  }

  select(n: Note): void {
    this.selected = n;
    this.form = { title: n.title, content: n.content ?? '' };
    this.showPreview = false;
  }

  save(): void {
    const title = this.form.title.trim();
    if (!title) { return; }
    const body = { title, content: this.form.content || null };
    if (this.selected) {
      this.noteService.update(this.selected.id, body).subscribe({
        next: (saved) => { this.replaceInList(saved); this.selected = saved; }
      });
    } else {
      this.noteService.create(body).subscribe({
        next: (created) => { this.notes.unshift(created); this.selected = created; }
      });
    }
  }

  remove(n: Note, ev: Event): void {
    ev.stopPropagation();
    if (!confirm(`Xoá ghi chú "${n.title}"?`)) { return; }
    this.noteService.delete(n.id).subscribe({
      next: () => {
        this.notes = this.notes.filter(x => x.id !== n.id);
        if (this.selected?.id === n.id) {
          this.notes.length ? this.select(this.notes[0]) : this.newNote();
        }
      }
    });
  }

  get rendered(): string {
    return marked.parse(this.form.content || '*Chưa có nội dung*', { async: false }) as string;
  }

  snippet(n: Note): string {
    const text = (n.content ?? '').replace(/[#*`>\-_]/g, '').trim();
    return text.length > 60 ? text.slice(0, 60) + '…' : (text || 'Không có nội dung');
  }

  private replaceInList(saved: Note): void {
    const i = this.notes.findIndex(x => x.id === saved.id);
    if (i >= 0) { this.notes[i] = saved; }
    // bubble most-recently-updated to top
    this.notes = [saved, ...this.notes.filter(x => x.id !== saved.id)];
  }
}
