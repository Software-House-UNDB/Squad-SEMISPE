import { IsBlockDateTime } from './create-space-block.dto';

export class BlockConflictsQueryDto {
  @IsBlockDateTime()
  startAt: string;

  @IsBlockDateTime()
  endAt: string;
}
