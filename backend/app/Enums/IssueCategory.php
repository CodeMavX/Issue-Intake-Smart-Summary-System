<?php

namespace App\Enums;

enum IssueCategory: string
{
    case Bug = 'bug';
    case Feature = 'feature';
    case Infrastructure = 'infrastructure';
    case Other = 'other';
}
